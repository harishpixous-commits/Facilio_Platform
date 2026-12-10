"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useFormState, useFormStatus } from "react-dom";
import { CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import {
  approveApplicationAction,
  rejectApplicationAction,
  transitionApplicationAction,
  reviewDocumentAction,
  addApplicationNoteAction,
  type LeasingResult,
} from "@/lib/leasing/actions";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { titleCase } from "@/lib/enums";

const NEXT_STEPS: Record<string, { status: string; label: string }[]> = {
  submitted: [{ status: "document_review", label: "Start document review" }],
  document_review: [{ status: "commercial_review", label: "Move to commercial review" }],
  commercial_review: [{ status: "site_visit", label: "Schedule site visit" }],
  site_visit: [],
};

export function ApplicationWorkflow({ appId, status, canApprove, registered }: { appId: string; status: string; canApprove: boolean; registered: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");

  const run = (fn: () => Promise<LeasingResult>, successMsg?: string) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast({ title: "Action failed", description: res.error, tone: "error" });
      else {
        toast({ title: successMsg ?? "Updated", description: res.message, tone: "success" });
        router.refresh();
      }
    });

  if (registered) {
    return (
      <div className="rounded-xl border border-green/30 bg-mint/40 p-3 text-sm text-green">
        <CheckCircle2 className="mr-1.5 inline h-4 w-4" /> Registered as a tenant company. Owner invited to activate their account.
      </div>
    );
  }

  const steps = NEXT_STEPS[status] ?? [];
  const closed = ["rejected", "expired", "cancelled"].includes(status);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {steps.map((s) => (
          <Button key={s.status} variant="secondary" size="sm" loading={pending} onClick={() => run(() => transitionApplicationAction(appId, s.status))}>
            {s.label} <ArrowRight className="h-4 w-4" />
          </Button>
        ))}
        {!closed && canApprove ? (
          <Button size="sm" loading={pending} onClick={() => run(() => approveApplicationAction(appId), "Application approved")}>
            <CheckCircle2 className="h-4 w-4" /> Approve &amp; register tenant
          </Button>
        ) : null}
        {!closed ? (
          <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
            <DialogTrigger asChild>
              <Button variant="danger" size="sm">
                <XCircle className="h-4 w-4" /> Reject
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Reject application</DialogTitle>
              </DialogHeader>
              <Textarea placeholder="Reason (shared internally)…" value={reason} onChange={(e) => setReason(e.target.value)} />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="ghost" type="button">Cancel</Button>
                </DialogClose>
                <Button
                  variant="danger"
                  loading={pending}
                  onClick={() =>
                    run(async () => {
                      const r = await rejectApplicationAction(appId, reason);
                      if (!r.error) setRejectOpen(false);
                      return r;
                    }, "Application rejected")
                  }
                >
                  Confirm reject
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
    </div>
  );
}

export function DocumentReview({ docId, status }: { docId: string; status: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  const act = (s: string) =>
    start(async () => {
      const res = await reviewDocumentAction(docId, s);
      if (res.error) toast({ title: "Failed", description: res.error, tone: "error" });
      else {
        toast({ title: `Document ${s}`, tone: "success" });
        router.refresh();
      }
    });
  return (
    <div className="flex items-center gap-1.5">
      <Badge tone={status === "approved" ? "green" : status === "rejected" ? "red" : "amber"}>{titleCase(status)}</Badge>
      {status !== "approved" ? (
        <button onClick={() => act("approved")} disabled={pending} className="text-xs font-medium text-green hover:underline">
          Approve
        </button>
      ) : null}
      {status !== "rejected" ? (
        <button onClick={() => act("rejected")} disabled={pending} className="text-xs font-medium text-status-blocked hover:underline">
          Reject
        </button>
      ) : null}
    </div>
  );
}

function NoteSubmit() {
  const { pending } = useFormStatus();
  return <Button type="submit" size="sm" loading={pending}>Add note</Button>;
}

export function NoteForm({ appId }: { appId: string }) {
  const action = addApplicationNoteAction.bind(null, appId);
  const [state, formAction] = useFormState<LeasingResult, FormData>(action, {});
  const ref = React.useRef<HTMLFormElement>(null);
  React.useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state.ok]);
  return (
    <form ref={ref} action={formAction} className="space-y-2">
      <Textarea name="body" placeholder="Add an internal note…" rows={2} />
      {state.error ? <p className="text-xs text-status-blocked">{state.error}</p> : null}
      <div className="flex justify-end"><NoteSubmit /></div>
    </form>
  );
}
