"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireOperator } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { audit } from "@/lib/audit";
import { createInvitation } from "@/lib/auth/service";
import { computeEstimate, type RateItemInput } from "@/lib/pricing/engine";
import { resolveConfigForProperty, getRule } from "@/lib/config/resolver";
import { APPLICATION_STATUSES } from "@/lib/enums";

export type LeasingResult = { ok?: boolean; error?: string; message?: string };

async function loadApp(operatorOrgId: string, appId: string) {
  return prisma.application.findFirst({ where: { id: appId, operatorOrgId } });
}

export async function transitionApplicationAction(appId: string, toStatus: string, reason?: string): Promise<LeasingResult> {
  const op = await requireOperator();
  if (!APPLICATION_STATUSES.includes(toStatus as (typeof APPLICATION_STATUSES)[number])) return { error: "Invalid status." };
  const app = await loadApp(op.operatorOrgId, appId);
  if (!app) return { error: "Application not found." };
  assert(op.resolver.canForProperty("application:update", app.propertyId) || op.resolver.can("application:update"), "Not allowed.");

  await prisma.$transaction([
    prisma.application.update({ where: { id: appId }, data: { status: toStatus, reasonCode: reason ?? app.reasonCode } }),
    prisma.applicationEvent.create({
      data: { operatorOrgId: op.operatorOrgId, applicationId: appId, type: "status_change", fromStatus: app.status, toStatus, actorUserId: op.user.id },
    }),
  ]);
  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: "application.transition", resourceType: "application", resourceId: appId, before: { status: app.status }, after: { status: toStatus }, reason });
  revalidatePath(`/app/applications/${appId}`);
  revalidatePath("/app/applications");
  return { ok: true };
}

export async function addApplicationNoteAction(appId: string, _prev: LeasingResult, formData: FormData): Promise<LeasingResult> {
  const op = await requireOperator();
  const app = await loadApp(op.operatorOrgId, appId);
  if (!app) return { error: "Application not found." };
  const body = String(formData.get("body") || "").trim();
  if (!body) return { error: "Write a note first." };
  await prisma.applicationNote.create({ data: { operatorOrgId: op.operatorOrgId, applicationId: appId, authorUserId: op.user.id, body, internal: true } });
  revalidatePath(`/app/applications/${appId}`);
  return { ok: true };
}

export async function reviewDocumentAction(docId: string, status: string): Promise<LeasingResult> {
  const op = await requireOperator();
  const doc = await prisma.applicationDocument.findFirst({ where: { id: docId, operatorOrgId: op.operatorOrgId }, include: { application: true } });
  if (!doc) return { error: "Document not found." };
  assert(op.resolver.canForProperty("document:review", doc.application.propertyId) || op.resolver.can("document:review"), "Not allowed.");
  await prisma.applicationDocument.update({ where: { id: docId }, data: { reviewStatus: status, reviewerUserId: op.user.id, reviewedAt: new Date() } });
  revalidatePath(`/app/applications/${doc.applicationId}`);
  return { ok: true };
}

export async function rejectApplicationAction(appId: string, reason: string): Promise<LeasingResult> {
  return transitionApplicationAction(appId, "rejected", reason || "Rejected by operator");
}

/**
 * Approve an application → register the tenant company, invite the owner and
 * create leaf space allocations (overbooking-guarded, inside a transaction).
 */
export async function approveApplicationAction(appId: string): Promise<LeasingResult> {
  const op = await requireOperator();
  const app = await prisma.application.findFirst({
    where: { id: appId, operatorOrgId: op.operatorOrgId },
    include: { spaceRequests: true, property: true },
  });
  if (!app) return { error: "Application not found." };
  assert(op.resolver.canForProperty("application:approve", app.propertyId) || op.resolver.can("application:approve"), "You cannot approve applications.");
  if (app.tenantOrgId) return { error: "This application is already registered." };

  const ownerRole = await prisma.role.findFirst({ where: { key: "tenant_owner", isSystem: true } });
  if (!ownerRole) return { error: "Tenant owner role missing (seed not run)." };

  // Pricing inputs for monthly rent computation.
  const [config, rateCard] = await Promise.all([
    resolveConfigForProperty(app.propertyId),
    prisma.rateCard.findFirst({ where: { operatorOrgId: op.operatorOrgId, propertyId: app.propertyId, isActive: true }, include: { items: true } }),
  ]);
  const rateItems: RateItemInput[] = (rateCard?.items ?? []).map((i) => ({
    chargeType: i.chargeType as RateItemInput["chargeType"], unit: i.unit as RateItemInput["unit"], amountMinor: i.amountMinor,
    period: i.period as RateItemInput["period"], taxRatePct: i.taxRatePct, taxInclusive: i.taxInclusive, refundable: i.refundable, escalationPct: i.escalationPct,
  }));
  const monthlyRentFor = (area: number) =>
    rateItems.length
      ? computeEstimate({ currency: app.property.currency, area, termMonths: app.termMonths ?? 12, rentalType: app.rentalType as "monthly", items: rateItems, depositMonths: getRule(config, "depositMonths", 3), dayCountBasis: getRule(config, "dayCountBasis", 30), prorationBasis: getRule(config, "prorationBasis", "thirty_day") as "thirty_day" }).monthlyRentMinor
      : 0;

  let tenantId = "";
  try {
    tenantId = await prisma.$transaction(async (tx) => {
      const tenant = await tx.org.create({
        data: {
          kind: "TENANT", name: app.companyName, legalName: app.legalEntityName, operatorOrgId: op.operatorOrgId,
          industryProfileId: app.industryProfileId, status: "active",
        },
      });

      const fromDate = app.moveInDate ?? new Date();
      const toDate = app.termMonths ? new Date(new Date(fromDate).setMonth(fromDate.getMonth() + app.termMonths)) : null;

      for (const req of app.spaceRequests) {
        if (!req.spaceId) continue;
        const space = await tx.space.findFirst({ where: { id: req.spaceId, operatorOrgId: op.operatorOrgId } });
        if (!space || space.status !== "available") continue;

        const [allocs, holds] = await Promise.all([
          tx.spaceAllocation.findMany({ where: { spaceId: space.id, status: "active" }, select: { allocatedArea: true } }),
          tx.hold.findMany({ where: { spaceId: space.id, status: "active", expiresAt: { gt: new Date() }, applicationId: { not: appId } }, select: { reservedArea: true } }),
        ]);
        const used = allocs.reduce((s, a) => s + a.allocatedArea, 0) + holds.reduce((s, h) => s + h.reservedArea, 0);
        const remaining = space.chargeableArea - used;
        const wanted = req.requestedArea ?? space.chargeableArea;
        if (wanted > remaining + 1e-6) {
          throw new Error(`Not enough available area in ${space.name} (${Math.floor(remaining)} sq ft free, ${Math.floor(wanted)} requested).`);
        }

        await tx.spaceAllocation.create({
          data: {
            operatorOrgId: op.operatorOrgId, propertyId: app.propertyId, spaceId: space.id, tenantOrgId: tenant.id, applicationId: appId,
            allocatedArea: wanted, allocatedCapacity: space.capacity ?? undefined, fromDate, toDate,
            status: "active", rentalType: app.rentalType, monthlyRentMinor: monthlyRentFor(wanted), currency: app.property.currency,
          },
        });
        // Release any holds this application had on the space.
        await tx.hold.updateMany({ where: { spaceId: space.id, applicationId: appId, status: "active" }, data: { status: "converted" } });
      }

      await tx.application.update({ where: { id: appId }, data: { tenantOrgId: tenant.id, status: "active", decidedAt: new Date() } });
      await tx.applicationEvent.create({ data: { operatorOrgId: op.operatorOrgId, applicationId: appId, type: "approved", fromStatus: app.status, toStatus: "active", actorUserId: op.user.id } });
      return tenant.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Approval failed." };
  }

  // Invite the owner (sends to Dev Mailbox in development).
  await createInvitation({
    orgId: tenantId, email: app.contactEmail, roleId: ownerRole.id, invitedByUserId: op.user.id, operatorOrgId: op.operatorOrgId,
  });
  await audit({ operatorOrgId: op.operatorOrgId, actorUserId: op.user.id, action: "application.approve", resourceType: "application", resourceId: appId, after: { tenantId } });
  revalidatePath(`/app/applications/${appId}`);
  revalidatePath("/app/applications");
  revalidatePath("/app/companies");
  return { ok: true, message: "Approved — tenant registered and owner invited (see Dev Mailbox for the activation link)." };
}
