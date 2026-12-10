"use client";

import * as React from "react";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { CheckCircle2, ArrowRight, ArrowLeft, Upload } from "lucide-react";
import { submitApplicationAction, type OnboardingResult } from "@/lib/onboarding/actions";
import { computeEstimate, type RateItemInput } from "@/lib/pricing/engine";
import { formatMoney } from "@/lib/money";
import { formatArea } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, NativeSelect } from "@/components/ui/field";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

type Space = { id: string; name: string; code: string; buildingCode: string; floorName: string; chargeableArea: number; remainingArea: number; visual: string; monthlyTotalMinor: number };
type Doc = { docType: string; label: string; required: boolean };

function SubmitButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="lg" loading={pending}>Submit application</Button>;
}

export function OnboardingWizard({
  property,
  spaces,
  rateItems,
  rules,
  requiredDocs,
  industries,
}: {
  property: { id: string; name: string; currency: string };
  spaces: Space[];
  rateItems: RateItemInput[];
  rules: { depositMonths: number; dayCountBasis: number; prorationBasis: "thirty_day" | "actual" };
  requiredDocs: Doc[];
  industries: { id: string; name: string }[];
}) {
  const [state, action] = useFormState<OnboardingResult, FormData>(submitApplicationAction, {});
  const [step, setStep] = React.useState(0);
  const [mode, setMode] = React.useState<"space" | "custom">(spaces.length ? "space" : "custom");
  const [spaceId, setSpaceId] = React.useState(spaces[0]?.id ?? "");
  const [customArea, setCustomArea] = React.useState(5000);
  const [rentalType, setRentalType] = React.useState("monthly");
  const [termMonths, setTermMonths] = React.useState(36);
  const [moveInDate, setMoveInDate] = React.useState("");

  const selectedSpace = spaces.find((s) => s.id === spaceId);
  const area = mode === "space" ? selectedSpace?.chargeableArea ?? 0 : customArea;

  const estimate = React.useMemo(
    () =>
      computeEstimate({
        currency: property.currency,
        area,
        termMonths,
        rentalType: rentalType as "monthly",
        moveInDate: moveInDate ? new Date(moveInDate) : null,
        items: rateItems,
        depositMonths: rules.depositMonths,
        dayCountBasis: rules.dayCountBasis,
        prorationBasis: rules.prorationBasis,
      }),
    [area, termMonths, rentalType, moveInDate, rateItems, rules, property.currency],
  );

  if (state.ok && state.reference) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
          <CheckCircle2 className="h-14 w-14 text-green" />
          <h2 className="text-2xl font-extrabold text-ink">Application submitted</h2>
          <p className="max-w-md text-muted">
            Your reference is <span className="font-bold text-ink">{state.reference}</span>. We&apos;ve reserved your selection while the operator reviews it. Track your status any time.
          </p>
          <div className="flex gap-2">
            <Button asChild><Link href={`/apply/track?ref=${state.reference}`}>Track application</Link></Button>
            <Button asChild variant="secondary"><Link href="/apply">Browse more</Link></Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const steps = ["Space & term", "Estimate", "Company & KYC"];

  return (
    <form action={action} className="space-y-5">
      {/* hidden fields that carry wizard state into the submit */}
      <input type="hidden" name="propertyId" value={property.id} />
      <input type="hidden" name="spaceId" value={mode === "space" ? spaceId : ""} />
      <input type="hidden" name="customArea" value={mode === "custom" ? "true" : "false"} />
      <input type="hidden" name="requestedArea" value={area} />
      <input type="hidden" name="rentalType" value={rentalType} />
      <input type="hidden" name="termMonths" value={termMonths} />
      <input type="hidden" name="moveInDate" value={moveInDate} />
      <input type="hidden" name="estimateSnapshot" value={JSON.stringify(estimate)} />

      {/* Stepper */}
      <div className="flex items-center gap-2">
        {steps.map((s, i) => (
          <React.Fragment key={s}>
            <div className={cn("flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium", i === step ? "bg-green text-white" : i < step ? "bg-mint/60 text-green" : "bg-paper text-muted")}>
              <span className={cn("flex h-5 w-5 items-center justify-center rounded-full text-xs", i === step ? "bg-white/20" : "bg-white")}>{i + 1}</span>
              <span className="hidden sm:inline">{s}</span>
            </div>
            {i < steps.length - 1 ? <div className="h-px flex-1 bg-line" /> : null}
          </React.Fragment>
        ))}
      </div>

      {/* Step 1 */}
      <div className={step === 0 ? "" : "hidden"}>
        <Card>
          <CardContent className="space-y-4 p-5">
            <div className="flex gap-2">
              <ModeBtn active={mode === "space"} onClick={() => setMode("space")} disabled={!spaces.length}>Pick a space</ModeBtn>
              <ModeBtn active={mode === "custom"} onClick={() => setMode("custom")}>Custom square footage</ModeBtn>
            </div>

            {mode === "space" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {spaces.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() => setSpaceId(s.id)}
                    className={cn("rounded-xl border p-3 text-left transition", s.id === spaceId ? "border-green bg-mint/40" : "border-line hover:border-green/40")}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-ink">{s.name}</span>
                      <StatusBadge status={s.visual as "available"} size="sm" />
                    </div>
                    <p className="text-xs text-muted">{s.buildingCode} · {s.floorName} · {s.code}</p>
                    <p className="mt-1 text-sm text-ink">{formatArea(s.chargeableArea)} · {s.monthlyTotalMinor ? formatMoney(s.monthlyTotalMinor, property.currency) + "/mo" : ""}</p>
                  </button>
                ))}
              </div>
            ) : (
              <Field label="Area you need (sq ft)" htmlFor="ob-area">
                <Input id="ob-area" type="number" min={100} value={customArea} onChange={(e) => setCustomArea(Number(e.target.value) || 0)} />
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Rental type" htmlFor="ob-rt">
                <NativeSelect id="ob-rt" value={rentalType} onChange={(e) => setRentalType(e.target.value)}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="lease">Lease (full term)</option>
                  <option value="daily">Daily</option>
                </NativeSelect>
              </Field>
              <Field label="Term (months)" htmlFor="ob-term">
                <Input id="ob-term" type="number" min={1} value={termMonths} onChange={(e) => setTermMonths(Number(e.target.value) || 1)} />
              </Field>
              <Field label="Preferred move-in" htmlFor="ob-move">
                <Input id="ob-move" type="date" value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} />
              </Field>
            </div>
          </CardContent>
        </Card>
        <div className="mt-3 flex justify-end">
          <Button type="button" onClick={() => setStep(1)} disabled={area <= 0}>Continue <ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Step 2 — estimate */}
      <div className={step === 1 ? "" : "hidden"}>
        <Card>
          <CardContent className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold text-ink">Itemised estimate</h3>
              <span className="text-sm text-muted">{formatArea(area)} · {rentalType}</span>
            </div>
            <div className="space-y-1.5 text-sm">
              {estimate.lines.map((l) => (
                <div key={l.key} className="flex items-center justify-between">
                  <span className="text-muted">{l.label}{l.recurring ? " /mo" : ""}{l.refundable ? " (refundable)" : ""}</span>
                  <span className="font-medium text-ink">{formatMoney(l.totalMinor, property.currency)}</span>
                </div>
              ))}
              <div className="my-2 border-t border-line" />
              <Line label="Monthly total (incl. tax)" value={formatMoney(estimate.monthlyTotalMinor, property.currency)} bold />
              <Line label={estimate.firstPeriodLabel + " + deposit + one-time"} value={formatMoney(estimate.firstInvoiceTotalMinor, property.currency)} />
              <Line label="12-month" value={formatMoney(estimate.forecast12Minor, property.currency)} />
              <Line label="24-month (with escalation)" value={formatMoney(estimate.forecast24Minor, property.currency)} />
            </div>
            {estimate.assumptions.length ? (
              <ul className="mt-3 space-y-0.5 border-t border-line pt-3 text-xs text-muted">
                {estimate.assumptions.map((a, i) => <li key={i}>• {a}</li>)}
              </ul>
            ) : null}
          </CardContent>
        </Card>
        <div className="mt-3 flex justify-between">
          <Button type="button" variant="secondary" onClick={() => setStep(0)}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <Button type="button" onClick={() => setStep(2)}>Continue <ArrowRight className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Step 3 — company + KYC */}
      <div className={step === 2 ? "" : "hidden"}>
        <Card>
          <CardContent className="space-y-4 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Company</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company name" htmlFor="c-name" required><Input id="c-name" name="companyName" required /></Field>
              <Field label="Legal entity" htmlFor="c-legal"><Input id="c-legal" name="legalEntityName" /></Field>
              <Field label="Industry" htmlFor="c-ind">
                <NativeSelect id="c-ind" name="industryProfileId" defaultValue="">
                  <option value="">Select…</option>
                  {industries.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
                </NativeSelect>
              </Field>
              <Field label="Headcount" htmlFor="c-hc"><Input id="c-hc" name="headcount" type="number" min={1} /></Field>
            </div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Authorised contact</p>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Name" htmlFor="c-cn" required><Input id="c-cn" name="contactName" required /></Field>
              <Field label="Email" htmlFor="c-ce" required><Input id="c-ce" name="contactEmail" type="email" required /></Field>
              <Field label="Phone" htmlFor="c-cp"><Input id="c-cp" name="contactPhone" /></Field>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" name="parkingNeeded" className="accent-green" /> Parking needed</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="utilitiesNeeded" className="accent-green" /> Utilities</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="fitoutNeeded" className="accent-green" /> Fit-out</label>
            </div>

            <p className="text-xs font-bold uppercase tracking-wide text-muted">KYC documents</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {requiredDocs.map((d) => (
                <div key={d.docType} className="rounded-xl border border-line p-3">
                  <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-ink">
                    <Upload className="h-3.5 w-3.5 text-muted" /> {d.label} {d.required ? <span className="text-orange">*</span> : <span className="text-xs text-muted">(optional)</span>}
                  </label>
                  <input type="file" name={`doc_${d.docType}`} accept=".pdf,.png,.jpg,.jpeg,.webp" required={d.required} className="block w-full text-xs text-muted file:mr-2 file:rounded-lg file:border-0 file:bg-mint/60 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-green" />
                </div>
              ))}
            </div>

            <label className="flex items-start gap-2 rounded-lg bg-paper/60 p-3 text-sm">
              <input type="checkbox" name="consent" className="mt-0.5 accent-green" required />
              <span className="text-muted">I confirm the details are accurate and accept the privacy notice for processing this application.</span>
            </label>

            {state.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
          </CardContent>
        </Card>
        <div className="mt-3 flex justify-between">
          <Button type="button" variant="secondary" onClick={() => setStep(1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <SubmitButton />
        </div>
      </div>
    </form>
  );
}

function ModeBtn({ active, onClick, disabled, children }: { active: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn("rounded-full px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-40", active ? "bg-green text-white" : "border border-line bg-card text-ink hover:border-green")}>
      {children}
    </button>
  );
}
function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span className={bold ? "font-bold text-ink" : "font-medium text-ink"}>{value}</span>
    </div>
  );
}
