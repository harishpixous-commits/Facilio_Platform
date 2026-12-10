"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth/context";
import { assert } from "@/lib/rbac/permissions";
import { createInvitation } from "@/lib/auth/service";
import { audit } from "@/lib/audit";
import { shortRef } from "@/lib/utils";

export type TenantResult = { ok?: boolean; error?: string; message?: string };

export async function updateCompanyAction(_prev: TenantResult, formData: FormData): Promise<TenantResult> {
  const t = await requireTenant();
  assert(t.resolver.hasAny("tenant_company:update"), "You cannot edit the company profile.");
  const parsed = z
    .object({ legalName: z.string().optional(), gstNumber: z.string().optional(), panNumber: z.string().optional() })
    .safeParse({ legalName: String(formData.get("legalName") || ""), gstNumber: String(formData.get("gstNumber") || ""), panNumber: String(formData.get("panNumber") || "") });
  if (!parsed.success) return { error: "Invalid input." };
  await prisma.org.update({ where: { id: t.org.id }, data: parsed.data });
  await audit({ orgId: t.org.id, operatorOrgId: t.operatorOrgId, actorUserId: t.user.id, action: "tenant.update_profile", resourceType: "org", resourceId: t.org.id });
  revalidatePath("/portal/company");
  return { ok: true, message: "Company profile updated." };
}

export async function inviteTenantUserAction(_prev: TenantResult, formData: FormData): Promise<TenantResult> {
  const t = await requireTenant();
  assert(t.resolver.hasAny("user:invite"), "You cannot invite users.");
  const parsed = z
    .object({ email: z.string().email(), roleId: z.string().min(1) })
    .safeParse({ email: String(formData.get("email") || ""), roleId: String(formData.get("roleId") || "") });
  if (!parsed.success) return { error: "Enter a valid email and role." };

  const role = await prisma.role.findUnique({ where: { id: parsed.data.roleId } });
  if (!role || role.portal !== "TENANT") return { error: "Invalid tenant role." };

  await createInvitation({ orgId: t.org.id, email: parsed.data.email, roleId: parsed.data.roleId, invitedByUserId: t.user.id, operatorOrgId: t.operatorOrgId });
  revalidatePath("/portal/users");
  return { ok: true, message: "Invitation sent — link is in the Dev Mailbox." };
}

export async function createExpansionAction(_prev: TenantResult, formData: FormData): Promise<TenantResult> {
  const t = await requireTenant();
  assert(t.resolver.hasAny("application:create"), "You cannot request expansion.");
  const propertyId = String(formData.get("propertyId") || "");
  const requestedArea = Number(formData.get("requestedArea") || 0);
  const notes = String(formData.get("notes") || "");
  if (!propertyId || requestedArea <= 0) return { error: "Choose a property and enter the area you need." };

  const property = await prisma.property.findFirst({ where: { id: propertyId, operatorOrgId: t.operatorOrgId } });
  if (!property) return { error: "Property not found." };

  const app = await prisma.application.create({
    data: {
      operatorOrgId: t.operatorOrgId, propertyId, tenantOrgId: t.org.id, applicationKind: "expansion", status: "submitted",
      reference: shortRef("EXP", Math.random().toString(36)), companyName: t.org.name, legalEntityName: t.org.legalName,
      contactName: t.user.name, contactEmail: t.user.email, rentalType: "monthly", notes, submittedAt: new Date(),
    },
  });
  await prisma.applicationSpaceRequest.create({ data: { operatorOrgId: t.operatorOrgId, applicationId: app.id, requestedArea, customArea: true } });
  await prisma.applicationEvent.create({ data: { operatorOrgId: t.operatorOrgId, applicationId: app.id, type: "submitted", toStatus: "submitted", actorUserId: t.user.id } });
  await audit({ orgId: t.org.id, operatorOrgId: t.operatorOrgId, actorUserId: t.user.id, action: "tenant.expansion_request", resourceType: "application", resourceId: app.id });
  revalidatePath("/portal/expansion");
  return { ok: true, message: "Expansion request submitted. The operator will review it." };
}
