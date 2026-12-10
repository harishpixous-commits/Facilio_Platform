"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { X, Eye, EyeOff } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatArea } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import { SPACE_LIFECYCLE, titleCase } from "@/lib/enums";
import { setSpaceStatusAction, setSpaceVisibilityAction } from "@/lib/inventory/actions";
import type { FlatSpace } from "./list-view";

export function SpaceDrawer({
  space,
  canManage,
  onClose,
}: {
  space: FlatSpace | null;
  canManage: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();

  if (!space) {
    return (
      <div className="hidden rounded-2xl border border-dashed border-line bg-paper/40 p-6 text-center text-sm text-muted lg:block">
        Select a space to see details, availability and its rental estimate.
      </div>
    );
  }

  const run = (fn: () => Promise<{ ok?: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.error) toast({ title: "Action failed", description: res.error, tone: "error" });
      else {
        toast({ title: "Updated", tone: "success" });
        router.refresh();
      }
    });

  return (
    <div className="rounded-2xl border border-line bg-card shadow-card">
      <div className="flex items-start justify-between border-b border-line p-4">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-ink">{space.name}</h3>
          <p className="text-xs text-muted">
            {space.code} · {space.buildingCode} · {space.floorName}
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-muted hover:bg-paper hover:text-ink" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={space.visual} />
          <Badge tone={space.visibility === "published" ? "green" : "neutral"}>{space.visibility}</Badge>
          <Badge tone="neutral">{space.typeName}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <Detail label="Chargeable area" value={formatArea(space.chargeableArea)} />
          <Detail label="Available" value={formatArea(space.remainingArea)} />
          <Detail label="Capacity" value={space.capacity ? `${space.capacity}` : "—"} />
          <Detail label="Seats" value={space.seats ? `${space.seats}` : "—"} />
        </div>

        {space.amenities.length ? (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Amenities</p>
            <div className="flex flex-wrap gap-1.5">
              {space.amenities.map((a) => (
                <Badge key={a} tone="neutral">
                  {a}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {/* Rental estimate */}
        <div className="rounded-xl border border-line bg-paper/50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rental estimate</p>
          {space.monthlyTotalMinor ? (
            <div className="mt-1.5 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Monthly (incl. tax)</span>
                <span className="font-bold text-ink">{formatMoney(space.monthlyTotalMinor, space.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Deposit</span>
                <span className="font-medium text-ink">{formatMoney(space.depositMinor, space.currency)}</span>
              </div>
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">No active rate card — publish one to price this space.</p>
          )}
        </div>

        {canManage ? (
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Operator actions</p>
            <div className="flex items-center gap-2">
              <label className="text-sm text-muted">Lifecycle</label>
              <NativeSelect
                className="h-9"
                value={space.status}
                disabled={pending}
                onChange={(e) => run(() => setSpaceStatusAction(space.id, e.target.value))}
              >
                {SPACE_LIFECYCLE.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {space.visibility === "published" ? (
              <Button variant="secondary" size="sm" className="w-full" loading={pending} onClick={() => run(() => setSpaceVisibilityAction(space.id, false))}>
                <EyeOff className="h-4 w-4" /> Unpublish (make internal)
              </Button>
            ) : (
              <Button variant="secondary" size="sm" className="w-full" loading={pending} onClick={() => run(() => setSpaceVisibilityAction(space.id, true))}>
                <Eye className="h-4 w-4" /> Publish for onboarding
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line p-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 font-semibold text-ink">{value}</div>
    </div>
  );
}
