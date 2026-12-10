"use server";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { shortRef } from "@/lib/utils";
import { getStorageService, getScanService, validateUpload, makeStorageKey, checksum, type ScanResult } from "@/lib/storage";
import { resolveConfigForProperty, getRule, requiredDocsFor } from "@/lib/config/resolver";

export type OnboardingResult = { ok?: boolean; error?: string; reference?: string };

const schema = z.object({
  propertyId: z.string().min(1),
  companyName: z.string().min(2, "Company name is required"),
  legalEntityName: z.string().optional(),
  industryProfileId: z.string().optional(),
  headcount: z.coerce.number().int().positive().optional(),
  contactName: z.string().min(2, "Contact name is required"),
  contactEmail: z.string().email("Valid email required"),
  contactPhone: z.string().optional(),
  rentalType: z.enum(["daily", "monthly", "yearly", "lease"]),
  termMonths: z.coerce.number().int().positive().optional(),
  moveInDate: z.string().optional(),
  spaceId: z.string().optional(),
  requestedArea: z.coerce.number().positive().optional(),
  customArea: z.coerce.boolean().optional(),
});

export async function submitApplicationAction(_prev: OnboardingResult, formData: FormData): Promise<OnboardingResult> {
  const parsed = schema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (formData.get("consent") !== "on") return { error: "Please accept the privacy notice to continue." };

  const property = await prisma.property.findFirst({ where: { id: v.propertyId, status: "active" } });
  if (!property) return { error: "Property is not available." };
  const operatorOrgId = property.operatorOrgId;

  const config = await resolveConfigForProperty(property.id);
  const requiredDocs = requiredDocsFor(config, "tenant").filter((d) => d.required);

  // Validate required document files are present and acceptable.
  const files: { docType: string; file: File }[] = [];
  for (const doc of requiredDocs) {
    const f = formData.get(`doc_${doc.docType}`);
    if (!(f instanceof File) || f.size === 0) return { error: `Please upload: ${doc.label}` };
    const err = validateUpload({ name: f.name, type: f.type, size: f.size });
    if (err) return { error: `${doc.label}: ${err}` };
    files.push({ docType: doc.docType, file: f });
  }
  // Optional documents too
  for (const doc of requiredDocsFor(config, "tenant").filter((d) => !d.required)) {
    const f = formData.get(`doc_${doc.docType}`);
    if (f instanceof File && f.size > 0) {
      const err = validateUpload({ name: f.name, type: f.type, size: f.size });
      if (err) return { error: `${doc.label}: ${err}` };
      files.push({ docType: doc.docType, file: f });
    }
  }

  const estimateSnapshot = String(formData.get("estimateSnapshot") || "") || null;
  const reference = shortRef("APP", `${Date.now()}${Math.random()}`);
  const storage = getStorageService();
  const scanner = getScanService();

  const app = await prisma.application.create({
    data: {
      operatorOrgId,
      propertyId: property.id,
      applicationKind: "new",
      status: "submitted",
      reference,
      companyName: v.companyName,
      legalEntityName: v.legalEntityName || null,
      industryProfileId: v.industryProfileId || null,
      headcount: v.headcount ?? null,
      contactName: v.contactName,
      contactEmail: v.contactEmail.toLowerCase(),
      contactPhone: v.contactPhone || null,
      rentalType: v.rentalType,
      termMonths: v.termMonths ?? null,
      moveInDate: v.moveInDate ? new Date(v.moveInDate) : null,
      parkingNeeded: formData.get("parkingNeeded") === "on",
      utilitiesNeeded: formData.get("utilitiesNeeded") === "on",
      fitoutNeeded: formData.get("fitoutNeeded") === "on",
      estimateSnapshot,
      submittedAt: new Date(),
    },
  });

  // Space request
  await prisma.applicationSpaceRequest.create({
    data: {
      operatorOrgId,
      applicationId: app.id,
      spaceId: v.spaceId || null,
      requestedArea: v.requestedArea ?? null,
      customArea: !!v.customArea,
      fromDate: v.moveInDate ? new Date(v.moveInDate) : null,
    },
  });

  // Store documents
  for (const { docType, file } of files) {
    const buf = Buffer.from(await file.arrayBuffer());
    const key = makeStorageKey(`applications/${app.id}`, file.name);
    await storage.put(key, buf);
    const scan: ScanResult = await scanner.scan(buf, { fileName: file.name, mime: file.type });
    const stored = await prisma.storedDocument.create({
      data: {
        operatorOrgId,
        ownerType: "application",
        ownerId: app.id,
        storageKey: key,
        fileName: file.name,
        mime: file.type,
        sizeBytes: file.size,
        checksum: checksum(buf),
        scanStatus: scan,
      },
    });
    await prisma.applicationDocument.create({
      data: { operatorOrgId, applicationId: app.id, storedDocumentId: stored.id, docType },
    });
  }

  // Reserve a hold on the chosen space (best-effort, overbooking-guarded).
  if (v.spaceId) {
    const space = await prisma.space.findFirst({ where: { id: v.spaceId, operatorOrgId, status: "available" } });
    if (space) {
      const [allocs, holds] = await Promise.all([
        prisma.spaceAllocation.findMany({ where: { spaceId: space.id, status: "active" }, select: { allocatedArea: true } }),
        prisma.hold.findMany({ where: { spaceId: space.id, status: "active", expiresAt: { gt: new Date() } }, select: { reservedArea: true } }),
      ]);
      const used = allocs.reduce((s, a) => s + a.allocatedArea, 0) + holds.reduce((s, h) => s + h.reservedArea, 0);
      const wanted = v.requestedArea ?? space.chargeableArea;
      if (wanted <= space.chargeableArea - used + 1e-6) {
        const ttl = getRule(config, "holdTtlHours", 24);
        await prisma.hold.create({
          data: { operatorOrgId, propertyId: property.id, spaceId: space.id, applicationId: app.id, reservedArea: wanted, expiresAt: new Date(Date.now() + ttl * 3600 * 1000), note: "Held from onboarding" },
        });
      }
    }
  }

  await prisma.applicationEvent.create({ data: { operatorOrgId, applicationId: app.id, type: "submitted", toStatus: "submitted" } });
  await audit({ operatorOrgId, action: "application.submit", resourceType: "application", resourceId: app.id, source: "public", after: { reference, company: v.companyName } });

  return { ok: true, reference };
}
