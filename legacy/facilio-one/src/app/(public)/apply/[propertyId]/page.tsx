import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublicOnboardingData } from "@/lib/onboarding/queries";
import { prisma } from "@/lib/prisma";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const dynamic = "force-dynamic";

export default async function ApplyPropertyPage({ params }: { params: { propertyId: string } }) {
  const data = await getPublicOnboardingData(params.propertyId);
  if (!data) notFound();

  const spaces = data.model.buildings
    .flatMap((b) => b.floors.flatMap((f) => f.spaces.map((s) => ({ ...s, buildingCode: b.code, floorName: f.name }))))
    .filter((s) => s.remainingArea > 0)
    .map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      buildingCode: s.buildingCode,
      floorName: s.floorName,
      chargeableArea: s.chargeableArea,
      remainingArea: s.remainingArea,
      visual: s.visual,
      monthlyTotalMinor: s.monthlyTotalMinor,
    }));

  const industries = await prisma.industryProfile.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <div className="space-y-6">
      <Link href="/apply" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All properties
      </Link>
      <div className="max-w-2xl">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{data.property.name}</h1>
        <p className="mt-1 text-muted">Choose a space, get an instant estimate, and apply. Your selection is held while we review.</p>
      </div>
      <OnboardingWizard
        property={data.property}
        spaces={spaces}
        rateItems={data.rateItems}
        rules={data.rules}
        requiredDocs={data.requiredDocs.map((d) => ({ docType: d.docType, label: d.label, required: d.required }))}
        industries={industries}
      />
    </div>
  );
}
