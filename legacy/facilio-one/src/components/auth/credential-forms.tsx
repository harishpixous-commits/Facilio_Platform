"use client";

import { useFormState, useFormStatus } from "react-dom";
import {
  acceptInvitationAction,
  resetPasswordAction,
  requestResetAction,
  type ActionState,
} from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      {label}
    </Button>
  );
}

export function InviteForm({ token, email }: { token: string; email: string }) {
  const [state, action] = useFormState<ActionState, FormData>(acceptInvitationAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="Email">
        <Input value={email} disabled />
      </Field>
      <Field label="Your name" htmlFor="name" required>
        <Input id="name" name="name" required placeholder="Full name" />
      </Field>
      <Field label="Create password" htmlFor="password" required hint="At least 10 characters, with upper, lower and a number.">
        <Input id="password" name="password" type="password" required />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" required>
        <Input id="confirm" name="confirm" type="password" required />
      </Field>
      {state?.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
      <Submit label="Activate account" />
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useFormState<ActionState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field label="New password" htmlFor="password" required hint="At least 10 characters, with upper, lower and a number.">
        <Input id="password" name="password" type="password" required />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" required>
        <Input id="confirm" name="confirm" type="password" required />
      </Field>
      {state?.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
      <Submit label="Set password" />
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useFormState<ActionState, FormData>(requestResetAction, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Work email" htmlFor="email" required>
        <Input id="email" name="email" type="email" required placeholder="you@company.com" />
      </Field>
      {state?.error ? <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p> : null}
      {state?.ok ? <p className="rounded-lg bg-mint/60 px-3 py-2 text-sm text-green">{state.message}</p> : null}
      <Submit label="Send reset link" />
    </form>
  );
}
