"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { updateCompanyAction, inviteTenantUserAction, createExpansionAction, type TenantResult } from "@/lib/tenant/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending}>{label}</Button>;
}

export function CompanyForm({ legalName, gstNumber, panNumber }: { legalName?: string | null; gstNumber?: string | null; panNumber?: string | null }) {
  const [state, action] = useFormState<TenantResult, FormData>(updateCompanyAction, {});
  const { toast } = useToast();
  React.useEffect(() => {
    if (state.ok) toast({ title: "Saved", description: state.message, tone: "success" });
  }, [state.ok, state.message, toast]);
  return (
    <form action={action} className="space-y-4">
      <Field label="Legal entity name" htmlFor="legalName">
        <Input id="legalName" name="legalName" defaultValue={legalName ?? ""} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="GST number" htmlFor="gstNumber">
          <Input id="gstNumber" name="gstNumber" defaultValue={gstNumber ?? ""} />
        </Field>
        <Field label="PAN" htmlFor="panNumber">
          <Input id="panNumber" name="panNumber" defaultValue={panNumber ?? ""} />
        </Field>
      </div>
      {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
      <div className="flex justify-end"><Submit label="Save changes" /></div>
    </form>
  );
}

export function InviteTenantUserForm({ roles }: { roles: { id: string; name: string }[] }) {
  const [state, action] = useFormState<TenantResult, FormData>(inviteTenantUserAction, {});
  const ref = React.useRef<HTMLFormElement>(null);
  const { toast } = useToast();
  React.useEffect(() => {
    if (state.ok) {
      ref.current?.reset();
      toast({ title: "Invitation sent", description: state.message, tone: "success" });
    }
  }, [state.ok, state.message, toast]);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field label="Email" htmlFor="tu-email" className="flex-1">
        <Input id="tu-email" name="email" type="email" required placeholder="colleague@company.com" />
      </Field>
      <Field label="Role" htmlFor="tu-role" className="sm:w-56">
        <NativeSelect id="tu-role" name="roleId" required defaultValue="">
          <option value="" disabled>Choose a role…</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </NativeSelect>
      </Field>
      <Submit label="Invite" />
      {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
    </form>
  );
}

export function ExpansionForm({ properties }: { properties: { id: string; name: string }[] }) {
  const [state, action] = useFormState<TenantResult, FormData>(createExpansionAction, {});
  const ref = React.useRef<HTMLFormElement>(null);
  const { toast } = useToast();
  React.useEffect(() => {
    if (state.ok) {
      ref.current?.reset();
      toast({ title: "Request submitted", description: state.message, tone: "success" });
    }
  }, [state.ok, state.message, toast]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Property" htmlFor="ex-prop" required>
          <NativeSelect id="ex-prop" name="propertyId" required defaultValue="">
            <option value="" disabled>Select a property…</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Additional area needed (sq ft)" htmlFor="ex-area" required>
          <Input id="ex-area" name="requestedArea" type="number" min={1} required placeholder="5000" />
        </Field>
      </div>
      <Field label="Notes" htmlFor="ex-notes">
        <Textarea id="ex-notes" name="notes" placeholder="Timeline, preferred floor, headcount growth…" />
      </Field>
      {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
      <div className="flex justify-end"><Submit label="Submit expansion request" /></div>
    </form>
  );
}
