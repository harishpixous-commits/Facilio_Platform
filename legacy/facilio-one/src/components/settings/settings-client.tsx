"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useFormState, useFormStatus } from "react-dom";
import { inviteUserAction, revokeInvitationAction, revokeSessionAction, revokeOtherSessionsAction, type SettingsResult } from "@/lib/settings/actions";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

function InviteSubmit() {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending}>Send invite</Button>;
}

export function InviteUserForm({ roles }: { roles: { id: string; name: string }[] }) {
  const [state, action] = useFormState<SettingsResult, FormData>(inviteUserAction, {});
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
      <Field label="Email" htmlFor="inv-email" className="flex-1">
        <Input id="inv-email" name="email" type="email" required placeholder="colleague@company.com" />
      </Field>
      <Field label="Role" htmlFor="inv-role" className="sm:w-56">
        <NativeSelect id="inv-role" name="roleId" required defaultValue="">
          <option value="" disabled>Choose a role…</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </NativeSelect>
      </Field>
      <InviteSubmit />
      {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
    </form>
  );
}

export function RevokeInviteButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <button
      onClick={() => start(async () => { await revokeInvitationAction(id); router.refresh(); })}
      disabled={pending}
      className="text-xs font-medium text-status-blocked hover:underline"
    >
      Revoke
    </button>
  );
}

export function RevokeSessionButton({ id, current }: { id: string; current: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  if (current) return <span className="text-xs font-medium text-green">This device</span>;
  return (
    <button
      onClick={() => start(async () => { const r = await revokeSessionAction(id); if (!r.error) { toast({ title: "Session revoked", tone: "success" }); router.refresh(); } })}
      disabled={pending}
      className="text-xs font-medium text-status-blocked hover:underline"
    >
      Revoke
    </button>
  );
}

export function RevokeOthersButton() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() => start(async () => { const r = await revokeOtherSessionsAction(); toast({ title: r.message ?? "Done", tone: "success" }); router.refresh(); })}
    >
      Sign out other sessions
    </Button>
  );
}
