"use client";

import * as React from "react";
import Link from "next/link";
import { useFormState, useFormStatus } from "react-dom";
import { loginAction, type ActionState } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

const DEMO = [
  ["Operator admin", "admin@facilio.dev"],
  ["Leasing officer", "leasing@facilio.dev"],
  ["Tenant owner", "owner@novacorp.dev"],
];

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full" loading={pending}>
      Sign in
    </Button>
  );
}

export function LoginForm({ initialError }: { initialError?: string }) {
  const [state, action] = useFormState<ActionState, FormData>(loginAction, { error: initialError });
  const [email, setEmail] = React.useState("admin@facilio.dev");
  const [password, setPassword] = React.useState("Password123!");

  return (
    <div className="space-y-5">
      <form action={action} className="space-y-4">
        <Field label="Work email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {state?.error ? (
          <p className="rounded-lg bg-[#fbe6e3] px-3 py-2 text-sm text-status-blocked">{state.error}</p>
        ) : null}
        <SubmitButton />
      </form>

      <div className="flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-green hover:underline">
          Forgot password?
        </Link>
        <Link href="/apply" className="text-muted hover:text-ink">
          Looking for space? Apply →
        </Link>
      </div>

      <div className="rounded-xl border border-dashed border-line bg-paper/60 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Demo accounts · password Password123!</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {DEMO.map(([label, mail]) => (
            <button
              key={mail}
              type="button"
              onClick={() => {
                setEmail(mail);
                setPassword("Password123!");
              }}
              className="rounded-full border border-line bg-card px-2.5 py-1 text-xs text-ink transition hover:border-green hover:text-green"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
