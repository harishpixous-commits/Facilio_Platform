/* eslint-disable no-console */
import { PrismaClient } from "@prisma/client";
import { allPermissions, ROLES, MODULES, expandGrants } from "../src/lib/rbac/catalog";
import { RULE_DEFAULTS } from "../src/lib/config/defaults";
import { hashPassword } from "../src/lib/auth/password";
import { toJson } from "../src/lib/json";
import { toMinor } from "../src/lib/money";

const prisma = new PrismaClient();

const PROPERTY_TYPES = [
  ["it_park", "IT park"],
  ["commercial_building", "Commercial building"],
  ["corporate_building", "Corporate building"],
  ["office_building", "Office building"],
  ["business_park", "Business park"],
  ["residential", "Apartments & residential"],
  ["hostel_pg", "Hostel / PG"],
  ["coliving_coworking", "Co-living & coworking"],
  ["mall", "Shopping complex / mall"],
  ["warehouse", "Warehouse"],
  ["industrial", "Industrial building"],
  ["educational", "Educational campus"],
  ["hospital", "Hospital"],
  ["hotel_resort", "Hotel & resort"],
  ["mixed_use", "Mixed-use building"],
  ["government", "Government / institutional"],
  ["custom", "Custom property type"],
];

const INDUSTRIES = [
  ["information_technology", "Information Technology"],
  ["manufacturing", "Manufacturing"],
  ["logistics", "Logistics & supply chain"],
  ["healthcare", "Healthcare"],
  ["education", "Education"],
  ["retail", "Retail"],
  ["hospitality", "Hospitality"],
  ["real_estate", "Real estate"],
  ["construction", "Construction"],
  ["government", "Government & public sector"],
  ["finance", "Finance & banking"],
  ["energy", "Energy & utilities"],
  ["agriculture", "Agriculture"],
  ["media", "Media & entertainment"],
  ["research", "Research & development"],
  ["startups_incubators", "Startups, incubators, accelerators"],
  ["nonprofit", "Non-profit & NGO"],
  ["custom", "Custom industry"],
];

const SPACE_TYPES = [
  ["whole_floor", "Whole floor", "whole_floor"],
  ["half_floor", "Half floor", "half_floor"],
  ["quarter_floor", "Quarter floor", "quarter_floor"],
  ["office_suite", "Office suite", "suite"],
  ["room", "Room", "room"],
  ["desk", "Desk", "desk"],
  ["work_area", "Work area", "work_area"],
  ["amenity", "Amenity", "amenity"],
  ["retail_unit", "Retail unit", "suite"],
  ["parking_slot", "Parking slot", "parking"],
  ["ward", "Ward", "room"],
  ["consulting_room", "Consulting room", "room"],
  ["custom", "Custom space", "custom"],
];

async function wipe() {
  // Delete in FK-safe order (children first) for idempotent re-seeding.
  const tables = [
    "applicationEvent", "applicationNote", "applicationDocument", "applicationSpaceRequest",
    "spaceAllocation", "hold", "spaceMedia", "space", "zone", "floor", "wing", "building",
    "rateCardItem", "rateCard", "propertyIndustry", "application", "property",
    "ruleDefault", "customFieldDef", "workflowTransition", "workflowState", "workflowDef",
    "complianceDocRequirement", "terminologyEntry", "moduleToggle", "configProfile",
    "storedDocument", "notification", "outboxEvent", "idempotencyKey",
    "membershipRole", "invitation", "session", "loginAttempt", "emailVerification",
    "passwordReset", "mfaFactor", "auditLog", "rolePermission", "membership",
    "role", "permission", "moduleDefinition", "user", "org",
    "spaceType", "industryProfile", "propertyType",
  ];
  for (const t of tables) {
    // @ts-expect-error dynamic model access
    await prisma[t].deleteMany({});
  }
}

async function createConfigProfile(
  level: string,
  refId: string | null,
  data: {
    modules?: { key: string; enabled: boolean }[];
    terminology?: Record<string, string>;
    complianceDocs?: { docType: string; label: string; required?: boolean; expiryTracked?: boolean; order?: number }[];
    customFields?: { entityType: string; key: string; label: string; dataType: string; required?: boolean; options?: unknown; order?: number }[];
    rules?: Record<string, unknown>;
    note?: string;
  },
) {
  const profile = await prisma.configProfile.create({
    data: { level, refId, version: 1, status: "published", note: data.note },
  });
  if (data.modules)
    await prisma.moduleToggle.createMany({
      data: data.modules.map((m) => ({ configProfileId: profile.id, moduleKey: m.key, enabled: m.enabled })),
    });
  if (data.terminology)
    await prisma.terminologyEntry.createMany({
      data: Object.entries(data.terminology).map(([key, value]) => ({ configProfileId: profile.id, key, value })),
    });
  if (data.complianceDocs)
    await prisma.complianceDocRequirement.createMany({
      data: data.complianceDocs.map((d, i) => ({
        configProfileId: profile.id,
        docType: d.docType,
        label: d.label,
        required: d.required ?? true,
        appliesTo: "tenant",
        expiryTracked: d.expiryTracked ?? false,
        order: d.order ?? i,
      })),
    });
  if (data.customFields)
    await prisma.customFieldDef.createMany({
      data: data.customFields.map((f, i) => ({
        configProfileId: profile.id,
        entityType: f.entityType,
        key: f.key,
        label: f.label,
        dataType: f.dataType,
        required: f.required ?? false,
        options: f.options ? toJson(f.options) : null,
        order: f.order ?? i,
      })),
    });
  if (data.rules)
    await prisma.ruleDefault.createMany({
      data: Object.entries(data.rules).map(([key, value]) => ({
        configProfileId: profile.id,
        key,
        value: toJson(value),
        dataType: typeof value,
      })),
    });
  return profile;
}

async function main() {
  console.log("Seeding Facilio One…");
  await wipe();

  // ---- Permissions ----
  const perms = allPermissions();
  await prisma.permission.createMany({
    data: perms.map((p) => ({ resource: p.resource, action: p.action, label: p.label, phase: p.phase })),
  });
  const permRows = await prisma.permission.findMany();
  const permId = new Map(permRows.map((p) => [`${p.resource}:${p.action}`, p.id]));

  // ---- System roles ----
  for (const role of ROLES) {
    const created = await prisma.role.create({
      data: { key: role.key, name: role.name, portal: role.portal, isSystem: true, description: role.description, orgId: null },
    });
    const grants = expandGrants(role.grants);
    const rp = [...grants].map((g) => permId.get(g)).filter(Boolean) as string[];
    if (rp.length)
      await prisma.rolePermission.createMany({ data: rp.map((permissionId) => ({ roleId: created.id, permissionId })) });
  }
  const roleByKey = new Map((await prisma.role.findMany()).map((r) => [r.key, r]));

  // ---- Module catalog ----
  await prisma.moduleDefinition.createMany({
    data: MODULES.map((m) => ({ key: m.key, name: m.name, category: m.category, phase: m.phase, description: m.description })),
  });

  // ---- Property types, industries, space types ----
  await prisma.propertyType.createMany({ data: PROPERTY_TYPES.map(([key, name]) => ({ key, name })) });
  await prisma.industryProfile.createMany({ data: INDUSTRIES.map(([key, name]) => ({ key, name })) });
  await prisma.spaceType.createMany({ data: SPACE_TYPES.map(([key, name, category]) => ({ key, name, category })) });
  const ptByKey = new Map((await prisma.propertyType.findMany()).map((p) => [p.key, p]));
  const indByKey = new Map((await prisma.industryProfile.findMany()).map((i) => [i.key, i]));
  const stByKey = new Map((await prisma.spaceType.findMany()).map((s) => [s.key, s]));

  // ---- GLOBAL config profile ----
  const allModulesEnabled = MODULES.map((m) => ({ key: m.key, enabled: true }));
  await createConfigProfile("GLOBAL", null, {
    note: "Platform defaults",
    modules: allModulesEnabled,
    terminology: {
      "entity.space": "Space",
      "entity.tenant": "Tenant company",
      "entity.application": "Application",
      "entity.property": "Property",
    },
    complianceDocs: [
      { docType: "gst_certificate", label: "GST registration certificate", expiryTracked: false },
      { docType: "pan_card", label: "PAN card (company)", expiryTracked: false },
      { docType: "incorporation_certificate", label: "Certificate of incorporation", expiryTracked: false },
      { docType: "address_proof", label: "Registered address proof", expiryTracked: false },
      { docType: "authorized_signatory_id", label: "Authorised signatory ID", expiryTracked: true },
    ],
    customFields: [{ entityType: "property", key: "fire_noc_number", label: "Fire NOC number", dataType: "string" }],
    rules: { ...RULE_DEFAULTS },
  });

  // ---- Property-type config: IT park & Hospital ----
  await createConfigProfile("PROPERTY_TYPE", ptByKey.get("it_park")!.id, {
    note: "IT park defaults",
    terminology: { "entity.space": "Office space", "entity.tenant": "IT company" },
    complianceDocs: [{ docType: "stpi_registration", label: "STPI registration (if applicable)", required: false, order: 6 }],
    customFields: [
      { entityType: "space", key: "server_room", label: "Dedicated server room", dataType: "boolean" },
      { entityType: "space", key: "raised_flooring", label: "Raised flooring", dataType: "boolean" },
    ],
  });
  await createConfigProfile("PROPERTY_TYPE", ptByKey.get("hospital")!.id, {
    note: "Hospital defaults",
    terminology: { "entity.space": "Clinical unit", "entity.tenant": "Department / operator" },
    complianceDocs: [
      { docType: "nabh_certificate", label: "NABH accreditation", required: false, expiryTracked: true, order: 6 },
      { docType: "biomedical_waste_auth", label: "Biomedical waste authorisation", expiryTracked: true, order: 7 },
      { docType: "fire_safety_certificate", label: "Fire safety certificate", expiryTracked: true, order: 8 },
    ],
    customFields: [
      { entityType: "space", key: "medical_gas", label: "Medical gas supply", dataType: "boolean" },
      { entityType: "space", key: "isolation_ready", label: "Isolation-ready", dataType: "boolean" },
    ],
  });

  // ---- Industry config: IT, Healthcare, Startups (startups vs IT create a rule conflict) ----
  await createConfigProfile("INDUSTRY", indByKey.get("information_technology")!.id, {
    note: "IT industry",
    terminology: { "field.headcount": "Seats" },
    rules: { escalationPct: 8 },
  });
  await createConfigProfile("INDUSTRY", indByKey.get("startups_incubators")!.id, {
    note: "Startups industry",
    rules: { escalationPct: 5, depositMonths: 2 },
  });
  await createConfigProfile("INDUSTRY", indByKey.get("healthcare")!.id, {
    note: "Healthcare industry",
    complianceDocs: [{ docType: "clinical_establishment_license", label: "Clinical establishment licence", expiryTracked: true, order: 9 }],
    rules: { escalationPct: 6 },
  });

  // ---- Operator org + users ----
  const operator = await prisma.org.create({
    data: { kind: "OPERATOR", name: "Facilio Operations", legalName: "Facilio Operations Pvt Ltd", gstNumber: "33AABCF1234A1Z5", status: "active" },
  });
  const pwd = await hashPassword("Password123!");

  async function createUser(email: string, name: string, opts: { isPlatform?: boolean } = {}) {
    return prisma.user.create({
      data: { email, name, passwordHash: pwd, status: "active", emailVerified: true, isPlatform: !!opts.isPlatform },
    });
  }
  async function addMembership(userId: string, orgId: string, roleKey: string) {
    const m = await prisma.membership.create({ data: { userId, orgId, status: "active" } });
    await prisma.membershipRole.create({ data: { membershipId: m.id, roleId: roleByKey.get(roleKey)!.id, scopeType: "ORG" } });
    return m;
  }

  const platformAdmin = await createUser("platform@facilio.dev", "Priya Menon", { isPlatform: true });
  const opAdmin = await createUser("admin@facilio.dev", "Arun Kumar");
  const leasing = await createUser("leasing@facilio.dev", "Divya Rao");
  const finance = await createUser("finance@facilio.dev", "Ravi Shankar");
  await addMembership(platformAdmin.id, operator.id, "operator_admin");
  await addMembership(opAdmin.id, operator.id, "operator_admin");
  await addMembership(leasing.id, operator.id, "leasing_officer");
  await addMembership(finance.id, operator.id, "finance_officer");

  // ================= ELCOT IT PARK =================
  const elcot = await prisma.property.create({
    data: {
      operatorOrgId: operator.id,
      propertyTypeId: ptByKey.get("it_park")!.id,
      name: "ELCOT IT Park",
      code: "ELCOT-CBE",
      timezone: "Asia/Kolkata",
      currency: "INR",
      locale: "en-IN",
      address: toJson({ city: "Coimbatore", state: "Tamil Nadu", country: "India", area: "25 acres" }),
      branding: toJson({ accent: "#1d6b4f", tagline: "Smart · Sustainable · Futuristic" }),
      description: "ELCOT IT Park, Coimbatore — 25-acre campus, 4 blocks, G+4, 1,200-car parking.",
      status: "active",
    },
  });
  await prisma.propertyIndustry.createMany({
    data: [
      { propertyId: elcot.id, industryProfileId: indByKey.get("information_technology")!.id, priority: 10, isPrimary: true },
      { propertyId: elcot.id, industryProfileId: indByKey.get("startups_incubators")!.id, priority: 5, isPrimary: false },
    ],
  });
  await createConfigProfile("PROPERTY", elcot.id, {
    note: "ELCOT overrides",
    rules: { holdTtlHours: 48 },
    customFields: [{ entityType: "property", key: "ev_charging", label: "EV charging points", dataType: "number" }],
  });

  // Rate card for ELCOT: ₹65/sqft/month rent (18% GST), 8% escalation, 3-month deposit, ₹1500/sqft one-time fit-out coordination
  const elcotRate = await prisma.rateCard.create({
    data: {
      operatorOrgId: operator.id, propertyId: elcot.id, name: "ELCOT standard office", scopeType: "property",
      currency: "INR", priority: 0, version: 1, isActive: true, status: "published", effectiveFrom: new Date("2026-01-01"),
    },
  });
  await prisma.rateCardItem.createMany({
    data: [
      { operatorOrgId: operator.id, rateCardId: elcotRate.id, chargeType: "rent", unit: "sqft", amountMinor: toMinor(65), period: "monthly", taxRatePct: 18, escalationPct: 8, label: "Base rent (per sq ft / month)", order: 0 },
      { operatorOrgId: operator.id, rateCardId: elcotRate.id, chargeType: "service", unit: "sqft", amountMinor: toMinor(12), period: "monthly", taxRatePct: 18, label: "CAM / service charge (per sq ft / month)", order: 1 },
      { operatorOrgId: operator.id, rateCardId: elcotRate.id, chargeType: "deposit", unit: "sqft", amountMinor: toMinor(195), period: "one_time", refundable: true, label: "Interest-free deposit (3 months)", order: 2 },
      { operatorOrgId: operator.id, rateCardId: elcotRate.id, chargeType: "one_time", unit: "fixed", amountMinor: toMinor(75000), period: "one_time", taxRatePct: 18, label: "Fit-out coordination (one-time)", order: 3 },
    ],
  });

  // Buildings (campus layout positions in metres for the 3D scene)
  type BSpec = { name: string; code: string; levels: number; posX: number; posY: number; width: number; depth: number; kind: "office" | "amenity" | "service" };
  const buildings: BSpec[] = [
    { name: "IT Office Block 1", code: "B1", levels: 5, posX: -55, posY: 0, width: 76, depth: 36, kind: "office" },
    { name: "IT Office Block 2", code: "B2", levels: 5, posX: 45, posY: 10, width: 76, depth: 36, kind: "office" },
    { name: "Admin Block", code: "ADM", levels: 3, posX: -20, posY: -60, width: 40, depth: 28, kind: "office" },
    { name: "Amphitheatre", code: "AMP", levels: 1, posX: 60, posY: -55, width: 30, depth: 30, kind: "amenity" },
    { name: "Cafeteria Block", code: "CAF", levels: 2, posX: 0, posY: 55, width: 34, depth: 22, kind: "amenity" },
    { name: "Service Block", code: "SVC", levels: 1, posX: 100, posY: -20, width: 24, depth: 18, kind: "service" },
  ];

  const FLOOR_NAMES = ["Ground floor", "First floor", "Second floor", "Third floor", "Fourth floor"];
  let spaceCount = 0;

  for (const b of buildings) {
    const building = await prisma.building.create({
      data: {
        operatorOrgId: operator.id, propertyId: elcot.id, name: b.name, code: b.code,
        floorsCount: b.levels, posX: b.posX, posY: b.posY, width: b.width, depth: b.depth,
        visibility: b.kind === "service" ? "internal" : "published", status: "available",
      },
    });

    for (let level = 0; level < b.levels; level++) {
      const floorArea = b.kind === "office" ? Math.round(b.width * b.depth * 10.764 * 0.85) : Math.round(b.width * b.depth * 10.764 * 0.6);
      const floor = await prisma.floor.create({
        data: {
          operatorOrgId: operator.id, propertyId: elcot.id, buildingId: building.id, level,
          name: FLOOR_NAMES[level] ?? `Level ${level}`, width: b.width, depth: b.depth, usableArea: floorArea,
          visibility: b.kind === "service" ? "internal" : "published",
          status: b.name === "IT Office Block 2" && level === 3 ? "under_maintenance" : "available",
        },
      });
      const zone = await prisma.zone.create({
        data: { operatorOrgId: operator.id, propertyId: elcot.id, buildingId: building.id, floorId: floor.id, name: "Wing A", code: `${b.code}-F${level}-A`, kind: b.kind === "office" ? "office" : "amenity" },
      });

      // Space generation
      const mkSpace = async (opts: {
        code: string; name: string; typeKey: string; area: number; capacity?: number; seats?: number;
        isLeaf?: boolean; parentSpaceId?: string; status?: string; visibility?: string; posX: number; posY: number; width: number; depth: number;
      }) => {
        spaceCount++;
        return prisma.space.create({
          data: {
            operatorOrgId: operator.id, propertyId: elcot.id, floorId: floor.id, zoneId: zone.id,
            spaceTypeId: stByKey.get(opts.typeKey)!.id, parentSpaceId: opts.parentSpaceId ?? null,
            code: opts.code, name: opts.name, isLeaf: opts.isLeaf ?? true,
            chargeableArea: opts.area, usableArea: Math.round(opts.area * 0.92), capacity: opts.capacity ?? null, seats: opts.seats ?? null,
            status: opts.status ?? "available", visibility: opts.visibility ?? "published",
            publishedVersion: (opts.visibility ?? "published") === "published" ? 1 : null,
            posX: opts.posX, posY: opts.posY, width: opts.width, depth: opts.depth,
            amenities: toJson(b.kind === "office" ? ["Central AC", "Power backup", "High-speed fibre"] : ["Common amenity"]),
          },
        });
      };

      if (b.kind === "office") {
        if (level === 0) {
          // Ground floor: reception + two retail units (amenity/retail)
          await mkSpace({ code: `${b.code}-G-REC`, name: "Reception & lobby", typeKey: "amenity", area: Math.round(floorArea * 0.4), status: "blocked", visibility: "internal", posX: 0, posY: 0, width: b.width * 0.5, depth: b.depth });
          await mkSpace({ code: `${b.code}-G-R1`, name: "Retail unit R1", typeKey: "retail_unit", area: Math.round(floorArea * 0.3), capacity: 20, posX: b.width * 0.28, posY: 0, width: b.width * 0.24, depth: b.depth });
          await mkSpace({ code: `${b.code}-G-R2`, name: "Retail unit R2", typeKey: "retail_unit", area: Math.round(floorArea * 0.3), capacity: 20, status: "available", visibility: "published", posX: -b.width * 0.28, posY: 0, width: b.width * 0.24, depth: b.depth });
        } else if (level % 2 === 1) {
          // Odd upper floors: whole-floor leasable
          await mkSpace({ code: `${b.code}-F${level}-WF`, name: `${FLOOR_NAMES[level]} — whole floor`, typeKey: "whole_floor", area: floorArea, capacity: Math.round(floorArea / 80), seats: Math.round(floorArea / 80), status: floor.status === "under_maintenance" ? "under_maintenance" : "available", posX: 0, posY: 0, width: b.width, depth: b.depth });
        } else {
          // Even upper floors: container subdivided into 2 half-floor suites (+ desks in one)
          const container = await mkSpace({ code: `${b.code}-F${level}`, name: `${FLOOR_NAMES[level]}`, typeKey: "whole_floor", area: floorArea, isLeaf: false, posX: 0, posY: 0, width: b.width, depth: b.depth });
          const half = Math.round(floorArea / 2);
          await mkSpace({ code: `${b.code}-F${level}-A`, name: `Suite ${level}A`, typeKey: "half_floor", area: half, parentSpaceId: container.id, capacity: Math.round(half / 80), seats: Math.round(half / 80), posX: -b.width * 0.25, posY: 0, width: b.width * 0.5, depth: b.depth });
          await mkSpace({ code: `${b.code}-F${level}-B`, name: `Suite ${level}B`, typeKey: "half_floor", area: half, parentSpaceId: container.id, capacity: Math.round(half / 80), seats: Math.round(half / 80), posX: b.width * 0.25, posY: 0, width: b.width * 0.5, depth: b.depth });
        }
      } else if (b.name === "Cafeteria Block") {
        await mkSpace({ code: `CAF-${level}-S1`, name: `Food stall ${level + 1}A`, typeKey: "retail_unit", area: 450, capacity: 30, status: "available", posX: -8, posY: 0, width: 16, depth: 22 });
        await mkSpace({ code: `CAF-${level}-S2`, name: `Food stall ${level + 1}B`, typeKey: "retail_unit", area: 450, capacity: 30, status: "available", posX: 8, posY: 0, width: 16, depth: 22 });
      } else if (b.name === "Amphitheatre") {
        await mkSpace({ code: `AMP-EVENT`, name: "Amphitheatre (event space)", typeKey: "amenity", area: 6000, capacity: 400, status: "available", posX: 0, posY: 0, width: 30, depth: 30 });
      } else {
        await mkSpace({ code: `${b.code}-${level}-U`, name: `${b.name} area`, typeKey: "amenity", area: 2000, status: "blocked", visibility: "internal", posX: 0, posY: 0, width: b.width, depth: b.depth });
      }
    }
  }

  // ---- Demo tenant company (NovaCorp) with allocation + active application ----
  const nova = await prisma.org.create({
    data: { kind: "TENANT", name: "NovaCorp Technologies", legalName: "NovaCorp Technologies Pvt Ltd", operatorOrgId: operator.id, gstNumber: "33AACCN9876B1Z2", industryProfileId: indByKey.get("information_technology")!.id, status: "active" },
  });
  const novaOwner = await createUser("owner@novacorp.dev", "Sanjay Verma");
  await addMembership(novaOwner.id, nova.id, "tenant_owner");

  // Allocate a half-floor suite to NovaCorp (partial → parent floor stays partially available)
  const suiteA = await prisma.space.findFirst({ where: { code: "B1-F2-A" } });
  if (suiteA) {
    await prisma.spaceAllocation.create({
      data: {
        operatorOrgId: operator.id, propertyId: elcot.id, spaceId: suiteA.id, tenantOrgId: nova.id,
        allocatedArea: suiteA.chargeableArea, allocatedCapacity: suiteA.capacity ?? undefined,
        fromDate: new Date("2026-04-01"), toDate: new Date("2029-03-31"),
        status: "active", rentalType: "monthly", monthlyRentMinor: toMinor(65 * suiteA.chargeableArea), currency: "INR",
      },
    });
  }
  // A full whole-floor allocation elsewhere (fully_allocated) + a hold (held)
  const wf3 = await prisma.space.findFirst({ where: { code: "B1-F3-WF" } });
  if (wf3) {
    await prisma.spaceAllocation.create({
      data: { operatorOrgId: operator.id, propertyId: elcot.id, spaceId: wf3.id, tenantOrgId: nova.id, allocatedArea: wf3.chargeableArea, fromDate: new Date("2026-02-01"), toDate: new Date("2028-01-31"), status: "active", rentalType: "monthly", monthlyRentMinor: toMinor(65 * wf3.chargeableArea), currency: "INR" },
    });
  }
  const wf1B2 = await prisma.space.findFirst({ where: { code: "B2-F1-WF" } });
  if (wf1B2) {
    await prisma.hold.create({
      data: { operatorOrgId: operator.id, propertyId: elcot.id, spaceId: wf1B2.id, reservedArea: wf1B2.chargeableArea, status: "active", expiresAt: new Date(Date.now() + 48 * 3600 * 1000), note: "Held for site visit" },
    });
  }

  // Applications: one active (NovaCorp registered) + one open in the pipeline
  await prisma.application.create({
    data: {
      operatorOrgId: operator.id, propertyId: elcot.id, tenantOrgId: nova.id, applicationKind: "new", status: "active",
      reference: "APP-NOVA01", companyName: "NovaCorp Technologies", legalEntityName: "NovaCorp Technologies Pvt Ltd",
      industryProfileId: indByKey.get("information_technology")!.id, headcount: 180,
      contactName: "Sanjay Verma", contactEmail: "owner@novacorp.dev", contactPhone: "+91 98400 11223",
      rentalType: "monthly", termMonths: 36, moveInDate: new Date("2026-04-01"),
      submittedAt: new Date("2026-01-10"), decidedAt: new Date("2026-01-18"), assignedToUserId: leasing.id,
    },
  });
  const openApp = await prisma.application.create({
    data: {
      operatorOrgId: operator.id, propertyId: elcot.id, applicationKind: "new", status: "document_review",
      reference: "APP-ORBIT2", companyName: "Orbit Analytics", legalEntityName: "Orbit Analytics LLP",
      industryProfileId: indByKey.get("information_technology")!.id, headcount: 60,
      contactName: "Meera Iyer", contactEmail: "meera@orbit.dev", contactPhone: "+91 90031 55667",
      rentalType: "monthly", termMonths: 24, moveInDate: new Date("2026-05-01"), submittedAt: new Date("2026-01-20"), assignedToUserId: leasing.id,
    },
  });
  const r2 = await prisma.space.findFirst({ where: { code: "B1-G-R2" } });
  await prisma.applicationSpaceRequest.create({
    data: { operatorOrgId: operator.id, applicationId: openApp.id, spaceId: r2?.id ?? null, requestedArea: r2?.chargeableArea ?? 3000, fromDate: new Date("2026-05-01") },
  });

  // ================= HOSPITAL (contrasting vertical, same code path) =================
  const hosp = await prisma.property.create({
    data: {
      operatorOrgId: operator.id, propertyTypeId: ptByKey.get("hospital")!.id, name: "Aster Health City",
      code: "ASTER-CBE", timezone: "Asia/Kolkata", currency: "INR", locale: "en-IN",
      address: toJson({ city: "Coimbatore", state: "Tamil Nadu", country: "India" }),
      branding: toJson({ accent: "#1e3442", tagline: "Care, configured" }),
      description: "Multi-block hospital — proves the platform is not IT-specific (config only).", status: "active",
    },
  });
  await prisma.propertyIndustry.create({ data: { propertyId: hosp.id, industryProfileId: indByKey.get("healthcare")!.id, priority: 10, isPrimary: true } });
  await createConfigProfile("PROPERTY", hosp.id, { note: "Hospital overrides", rules: { depositMonths: 2 } });

  const hospRate = await prisma.rateCard.create({
    data: { operatorOrgId: operator.id, propertyId: hosp.id, name: "Clinical unit standard", scopeType: "property", currency: "INR", isActive: true, status: "published", effectiveFrom: new Date("2026-01-01") },
  });
  await prisma.rateCardItem.createMany({
    data: [
      { operatorOrgId: operator.id, rateCardId: hospRate.id, chargeType: "rent", unit: "sqft", amountMinor: toMinor(90), period: "monthly", taxRatePct: 18, escalationPct: 6, label: "Clinical unit rent (per sq ft / month)", order: 0 },
      { operatorOrgId: operator.id, rateCardId: hospRate.id, chargeType: "deposit", unit: "sqft", amountMinor: toMinor(180), period: "one_time", refundable: true, label: "Deposit (2 months)", order: 1 },
    ],
  });

  const hospBuildings = [
    { name: "OPD Block", code: "OPD", levels: 3, posX: -40, posY: 0, width: 50, depth: 30 },
    { name: "IPD Tower", code: "IPD", levels: 7, posX: 40, posY: 0, width: 44, depth: 30 },
  ];
  for (const b of hospBuildings) {
    const building = await prisma.building.create({
      data: { operatorOrgId: operator.id, propertyId: hosp.id, name: b.name, code: b.code, floorsCount: b.levels, posX: b.posX, posY: b.posY, width: b.width, depth: b.depth, visibility: "published", status: "available" },
    });
    for (let level = 0; level < Math.min(b.levels, 3); level++) {
      const floorArea = Math.round(b.width * b.depth * 10.764 * 0.8);
      const floor = await prisma.floor.create({
        data: { operatorOrgId: operator.id, propertyId: hosp.id, buildingId: building.id, level, name: `Level ${level}`, width: b.width, depth: b.depth, usableArea: floorArea, visibility: "published", status: "available" },
      });
      const zone = await prisma.zone.create({ data: { operatorOrgId: operator.id, propertyId: hosp.id, buildingId: building.id, floorId: floor.id, name: "Wing", code: `${b.code}-F${level}`, kind: "office" } });
      const type = b.code === "OPD" ? "consulting_room" : "ward";
      for (let i = 0; i < 3; i++) {
        spaceCount++;
        await prisma.space.create({
          data: {
            operatorOrgId: operator.id, propertyId: hosp.id, floorId: floor.id, zoneId: zone.id,
            spaceTypeId: stByKey.get(type)!.id, code: `${b.code}-F${level}-U${i + 1}`,
            name: b.code === "OPD" ? `Consulting room ${level}${i + 1}` : `Ward ${level}${i + 1}`,
            chargeableArea: b.code === "OPD" ? 350 : 1200, capacity: b.code === "OPD" ? 4 : 12,
            status: level === 0 && i === 0 ? "under_maintenance" : "available", visibility: "published", publishedVersion: 1,
            posX: (i - 1) * b.width * 0.3, posY: 0, width: b.width * 0.28, depth: b.depth * 0.8,
            amenities: toJson(b.code === "OPD" ? ["Examination table", "Wash basin"] : ["Piped oxygen", "Nurse call"]),
          },
        });
      }
    }
  }

  console.log(`Seed complete: ${spaceCount} spaces across ELCOT IT Park + Aster Health City.`);
  console.log("\nDemo logins (password: Password123!):");
  console.log("  Operator admin     admin@facilio.dev");
  console.log("  Platform super     platform@facilio.dev");
  console.log("  Leasing officer    leasing@facilio.dev");
  console.log("  Finance officer    finance@facilio.dev");
  console.log("  Tenant owner       owner@novacorp.dev");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
