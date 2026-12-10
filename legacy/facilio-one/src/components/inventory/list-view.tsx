"use client";

import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Badge } from "@/components/ui/badge";
import { formatArea } from "@/lib/utils";
import { formatMoney } from "@/lib/money";
import type { InventorySpace } from "@/lib/inventory/viewer-data";

export type FlatSpace = InventorySpace & { floorName: string; buildingCode: string };

export function ListView({
  rows,
  selectedSpaceId,
  onSelectSpace,
  showMoney = true,
}: {
  rows: FlatSpace[];
  selectedSpaceId: string | null;
  onSelectSpace: (id: string) => void;
  showMoney?: boolean;
}) {
  if (!rows.length) {
    return <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">No spaces match the current filters.</div>;
  }
  return (
    <div className="rounded-xl border border-line bg-card">
      <Table>
        <THead>
          <TR>
            <TH>Space</TH>
            <TH>Location</TH>
            <TH>Type</TH>
            <TH className="text-right">Area</TH>
            <TH className="text-right">Available</TH>
            <TH>Status</TH>
            <TH>Visibility</TH>
            {showMoney ? <TH className="text-right">Monthly</TH> : null}
          </TR>
        </THead>
        <TBody>
          {rows.map((s) => (
            <TR
              key={s.id}
              onClick={() => onSelectSpace(s.id)}
              className={`cursor-pointer transition hover:bg-paper ${s.id === selectedSpaceId ? "bg-mint/40" : ""}`}
            >
              <TD>
                <div className="font-medium text-ink">{s.name}</div>
                <div className="text-xs text-muted">{s.code}</div>
              </TD>
              <TD className="text-xs text-muted">
                {s.buildingCode} · {s.floorName}
              </TD>
              <TD className="text-xs">{s.typeName}</TD>
              <TD className="text-right">{formatArea(s.chargeableArea)}</TD>
              <TD className="text-right">{formatArea(s.remainingArea)}</TD>
              <TD>
                <StatusBadge status={s.visual} size="sm" />
              </TD>
              <TD>
                <Badge tone={s.visibility === "published" ? "green" : "neutral"}>{s.visibility}</Badge>
              </TD>
              {showMoney ? <TD className="text-right text-sm">{s.monthlyTotalMinor ? formatMoney(s.monthlyTotalMinor, s.currency) : "—"}</TD> : null}
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
