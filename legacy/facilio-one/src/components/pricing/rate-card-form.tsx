"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Plus, Trash2 } from "lucide-react";
import { createRateCardAction, type RateCardResult } from "@/lib/pricing/actions";
import { computeEstimate, type RateItemInput } from "@/lib/pricing/engine";
import { CHARGE_TYPES, RATE_UNITS, RATE_PERIODS, titleCase } from "@/lib/enums";
import { formatMoney } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, Input, NativeSelect } from "@/components/ui/field";

type Row = {
  chargeType: string;
  unit: string;
  amount: number;
  period: string;
  taxRatePct: number;
  taxInclusive: boolean;
  refundable: boolean;
  escalationPct: number;
  label: string;
};

const emptyRow: Row = { chargeType: "rent", unit: "sqft", amount: 65, period: "monthly", taxRatePct: 18, taxInclusive: false, refundable: false, escalationPct: 8, label: "" };

function Submit() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="lg" loading={pending}>Create rate card</Button>;
}

export function RateCardForm({ properties, defaultPropertyId }: { properties: { id: string; name: string }[]; defaultPropertyId: string }) {
  const [state, action] = useFormState<RateCardResult, FormData>(createRateCardAction, {});
  const [rows, setRows] = React.useState<Row[]>([{ ...emptyRow }]);
  const [area, setArea] = React.useState(10000);

  const update = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  const remove = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));

  const estimate = React.useMemo(() => {
    const items: RateItemInput[] = rows.map((r) => ({
      chargeType: r.chargeType as RateItemInput["chargeType"],
      unit: r.unit as RateItemInput["unit"],
      amountMinor: Math.round(r.amount * 100),
      period: r.period as RateItemInput["period"],
      taxRatePct: r.taxRatePct,
      taxInclusive: r.taxInclusive,
      refundable: r.refundable,
      escalationPct: r.escalationPct,
      label: r.label,
    }));
    return computeEstimate({ currency: "INR", area, termMonths: 12, rentalType: "monthly", items, depositMonths: 3, dayCountBasis: 30, prorationBasis: "thirty_day" });
  }, [rows, area]);

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-3">
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
      <div className="space-y-4 lg:col-span-2">
        <Card>
          <CardContent className="space-y-4 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Rate card</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="rc-name" required>
                <Input id="rc-name" name="name" required placeholder="Standard office 2026" />
              </Field>
              <Field label="Property" htmlFor="rc-prop" required>
                <NativeSelect id="rc-prop" name="propertyId" defaultValue={defaultPropertyId} required>
                  {properties.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Scope" htmlFor="rc-scope">
                <NativeSelect id="rc-scope" name="scopeType" defaultValue="property">
                  <option value="property">Whole property</option>
                  <option value="building">Building</option>
                  <option value="floor">Floor</option>
                  <option value="zone">Zone</option>
                  <option value="space_type">Space type</option>
                </NativeSelect>
              </Field>
              <Field label="Effective from" htmlFor="rc-eff">
                <Input id="rc-eff" name="effectiveFrom" type="date" defaultValue="2026-01-01" />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="publish" className="accent-green" defaultChecked /> Publish &amp; make active immediately
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Charge lines</p>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRows((r) => [...r, { ...emptyRow, chargeType: "service", amount: 0, escalationPct: 0 }])}>
                <Plus className="h-4 w-4" /> Add line
              </Button>
            </div>
            {rows.map((row, i) => (
              <div key={i} className="rounded-xl border border-line p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <LabeledSelect label="Charge" value={row.chargeType} onChange={(v) => update(i, { chargeType: v })} options={CHARGE_TYPES} />
                  <LabeledSelect label="Unit" value={row.unit} onChange={(v) => update(i, { unit: v })} options={RATE_UNITS} />
                  <LabeledNum label="Amount (₹)" value={row.amount} onChange={(v) => update(i, { amount: v })} />
                  <LabeledSelect label="Period" value={row.period} onChange={(v) => update(i, { period: v })} options={RATE_PERIODS} />
                  <LabeledNum label="GST %" value={row.taxRatePct} onChange={(v) => update(i, { taxRatePct: v })} />
                  <LabeledNum label="Escalation %" value={row.escalationPct} onChange={(v) => update(i, { escalationPct: v })} />
                  <label className="flex items-end gap-1.5 pb-1 text-xs">
                    <input type="checkbox" className="accent-green" checked={row.taxInclusive} onChange={(e) => update(i, { taxInclusive: e.target.checked })} /> Tax incl.
                  </label>
                  <div className="flex items-end">
                    {rows.length > 1 ? (
                      <button type="button" onClick={() => remove(i)} className="mb-0.5 inline-flex items-center gap-1 text-xs text-status-blocked hover:underline">
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        {state.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
        <div className="flex justify-end"><Submit /></div>
      </div>

      {/* Live estimate */}
      <div className="lg:col-span-1">
        <Card className="sticky top-20">
          <CardContent className="space-y-3 p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-muted">Live estimate</p>
            <Field label="Area (sq ft)" htmlFor="rc-area">
              <Input id="rc-area" type="number" value={area} onChange={(e) => setArea(Number(e.target.value) || 0)} />
            </Field>
            <div className="space-y-1.5 border-t border-line pt-3 text-sm">
              <EstRow label="Monthly (ex-tax)" value={formatMoney(estimate.monthlySubtotalMinor)} />
              <EstRow label="GST" value={formatMoney(estimate.monthlyTaxMinor)} />
              <EstRow label="Monthly total" value={formatMoney(estimate.monthlyTotalMinor)} bold />
              <EstRow label="Deposit" value={formatMoney(estimate.depositMinor)} />
              <EstRow label="First invoice" value={formatMoney(estimate.firstInvoiceTotalMinor)} />
              <div className="border-t border-line pt-2" />
              <EstRow label="12-month" value={formatMoney(estimate.forecast12Minor)} />
              <EstRow label="24-month (+esc.)" value={formatMoney(estimate.forecast24Minor)} />
            </div>
            <p className="text-xs text-muted">Computed live by the pricing engine (integer paise, half-up rounding).</p>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}

function LabeledSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly string[] }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-muted">{label}</label>
      <NativeSelect className="h-9" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>{titleCase(o)}</option>
        ))}
      </NativeSelect>
    </div>
  );
}
function LabeledNum({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label className="mb-1 block text-[11px] text-muted">{label}</label>
      <Input className="h-9" type="number" value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </div>
  );
}
function EstRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted">{label}</span>
      <span className={bold ? "font-bold text-ink" : "font-medium text-ink"}>{value}</span>
    </div>
  );
}
