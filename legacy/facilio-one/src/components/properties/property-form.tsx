"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { createPropertyAction, type FormResult } from "@/lib/properties/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/field";
import { Card, CardContent } from "@/components/ui/card";

type Option = { id: string; name: string };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" loading={pending}>
      Create property
    </Button>
  );
}

export function PropertyForm({ types, industries }: { types: Option[]; industries: Option[] }) {
  const [state, action] = useFormState<FormResult, FormData>(createPropertyAction, {});
  const [primary, setPrimary] = React.useState(industries[0]?.id ?? "");

  return (
    <form action={action} className="space-y-4">
      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Basics</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Property name" htmlFor="name" required error={state.fieldErrors?.name}>
              <Input id="name" name="name" placeholder="e.g. ELCOT IT Park" required />
            </Field>
            <Field label="Short code" htmlFor="code" required hint="Uppercase; letters, numbers, hyphens" error={state.fieldErrors?.code}>
              <Input id="code" name="code" placeholder="ELCOT-CBE" required />
            </Field>
            <Field label="Property type" htmlFor="propertyTypeId" required error={state.fieldErrors?.propertyTypeId}>
              <NativeSelect id="propertyTypeId" name="propertyTypeId" required defaultValue="">
                <option value="" disabled>
                  Select a type…
                </option>
                {types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="City" htmlFor="city">
              <Input id="city" name="city" placeholder="Coimbatore" />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Localisation</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Currency" htmlFor="currency">
              <NativeSelect id="currency" name="currency" defaultValue="INR">
                <option value="INR">INR — ₹</option>
                <option value="USD">USD — $</option>
                <option value="AED">AED — د.إ</option>
                <option value="GBP">GBP — £</option>
              </NativeSelect>
            </Field>
            <Field label="Timezone" htmlFor="timezone">
              <NativeSelect id="timezone" name="timezone" defaultValue="Asia/Kolkata">
                <option value="Asia/Kolkata">Asia/Kolkata</option>
                <option value="Asia/Dubai">Asia/Dubai</option>
                <option value="Europe/London">Europe/London</option>
                <option value="America/New_York">America/New_York</option>
              </NativeSelect>
            </Field>
            <Field label="Locale" htmlFor="locale">
              <NativeSelect id="locale" name="locale" defaultValue="en-IN">
                <option value="en-IN">en-IN</option>
                <option value="en-US">en-US</option>
                <option value="en-GB">en-GB</option>
              </NativeSelect>
            </Field>
          </div>
          <Field label="Tagline" htmlFor="tagline">
            <Input id="tagline" name="tagline" placeholder="Smart · Sustainable · Futuristic" />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-muted">Industries</p>
          <p className="text-sm text-muted">
            Configuration inherits Global → Property Type → Industries (by priority) → Property override. The primary
            industry wins conflicts.
          </p>
          <Field label="Primary industry" htmlFor="primaryIndustryId" required error={state.fieldErrors?.primaryIndustryId}>
            <NativeSelect
              id="primaryIndustryId"
              name="primaryIndustryId"
              value={primary}
              onChange={(e) => setPrimary(e.target.value)}
            >
              {industries.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">Additional industries (optional)</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {industries
                .filter((i) => i.id !== primary)
                .map((i) => (
                  <label key={i.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                    <input type="checkbox" name="secondaryIndustryIds" value={i.id} className="accent-green" />
                    {i.name}
                  </label>
                ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {state.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
      <div className="flex justify-end gap-2">
        <Submit />
      </div>
    </form>
  );
}
