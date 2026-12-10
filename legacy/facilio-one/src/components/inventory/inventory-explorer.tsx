"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { List, Map, Boxes, RotateCcw, Search } from "lucide-react";
import { NativeSelect, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { StatusLegend } from "@/components/ui/status-badge";
import { ListView, type FlatSpace } from "./list-view";
import { Plan2D } from "./plan-2d";
import { SpaceDrawer } from "./space-drawer";
import { AddSpaceDialog } from "./add-space-dialog";
import type { InventoryModel } from "@/lib/inventory/viewer-data";
import type { VisualStatus } from "@/lib/enums";

const Scene3D = dynamic(() => import("./scene-3d"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[480px] items-center justify-center rounded-xl border border-line bg-paper/40 text-sm text-muted">
      Loading 3D scene…
    </div>
  ),
});

type View = "list" | "2d" | "3d";
const LEGEND: VisualStatus[] = ["available", "partially_allocated", "fully_allocated", "held", "reserved", "blocked", "under_maintenance"];

export function InventoryExplorer({
  model,
  properties,
  canManage,
  spaceTypes,
  initialFloorId,
}: {
  model: InventoryModel;
  properties: { id: string; name: string }[];
  canManage: boolean;
  spaceTypes: { id: string; name: string }[];
  initialFloorId?: string;
}) {
  const router = useRouter();
  const [view, setView] = React.useState<View>("2d");
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [resetSignal, setResetSignal] = React.useState(0);

  const flat: FlatSpace[] = React.useMemo(
    () =>
      model.buildings.flatMap((b) =>
        b.floors.flatMap((f) => f.spaces.map((s) => ({ ...s, floorName: f.name, buildingCode: b.code }))),
      ),
    [model],
  );
  const floors = React.useMemo(
    () => model.buildings.flatMap((b) => b.floors.map((f) => ({ id: f.id, label: `${b.code} · ${f.name}` }))),
    [model],
  );

  const [selectedFloorId, setSelectedFloorId] = React.useState<string | null>(
    initialFloorId || floors[0]?.id || null,
  );
  const [selectedSpaceId, setSelectedSpaceId] = React.useState<string | null>(null);

  const selectedFloor =
    model.buildings.flatMap((b) => b.floors).find((f) => f.id === selectedFloorId) ?? null;

  const rows = React.useMemo(
    () =>
      flat.filter((s) => {
        if (search && !`${s.name} ${s.code}`.toLowerCase().includes(search.toLowerCase())) return false;
        if (statusFilter !== "all" && s.visual !== statusFilter) return false;
        if (typeFilter !== "all" && s.typeCategory !== typeFilter) return false;
        return true;
      }),
    [flat, search, statusFilter, typeFilter],
  );

  const selectSpace = React.useCallback(
    (id: string) => {
      setSelectedSpaceId(id);
      const sp = flat.find((s) => s.id === id);
      if (sp) setSelectedFloorId(sp.floorId);
    },
    [flat],
  );

  const selectedSpace = flat.find((s) => s.id === selectedSpaceId) ?? null;
  const types = Array.from(new Set(flat.map((s) => s.typeCategory)));
  const parents = selectedFloor ? selectedFloor.spaces.map((s) => ({ id: s.id, name: s.name })) : [];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {properties.length > 1 ? (
          <NativeSelect
            className="h-9 w-auto"
            value={model.propertyId}
            onChange={(e) => router.push(`/app/spaces?property=${e.target.value}`)}
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </NativeSelect>
        ) : null}

        <NativeSelect className="h-9 w-auto" value={selectedFloorId ?? ""} onChange={(e) => setSelectedFloorId(e.target.value)}>
          {floors.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </NativeSelect>

        <div className="ml-auto flex items-center gap-1 rounded-xl border border-line bg-paper p-1">
          <ViewBtn active={view === "list"} onClick={() => setView("list")} icon={List} label="List" />
          <ViewBtn active={view === "2d"} onClick={() => setView("2d")} icon={Map} label="2D" />
          <ViewBtn active={view === "3d"} onClick={() => setView("3d")} icon={Boxes} label="3D" />
        </div>
        {view === "3d" ? (
          <Button variant="secondary" size="sm" onClick={() => setResetSignal((n) => n + 1)}>
            <RotateCcw className="h-4 w-4" /> Reset view
          </Button>
        ) : null}
        {canManage && selectedFloorId ? (
          <AddSpaceDialog floorId={selectedFloorId} floorName={selectedFloor?.name ?? ""} spaceTypes={spaceTypes} parents={parents} />
        ) : null}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" />
          <Input className="h-9 w-56 pl-8" placeholder="Search spaces…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect className="h-9 w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          {LEGEND.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, " ")}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect className="h-9 w-auto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="all">All types</option>
          {types.map((t) => (
            <option key={t} value={t}>
              {t.replace(/_/g, " ")}
            </option>
          ))}
        </NativeSelect>
        <span className="ml-auto text-sm text-muted">{rows.length} spaces</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {view === "list" ? (
            <ListView rows={rows} selectedSpaceId={selectedSpaceId} onSelectSpace={selectSpace} />
          ) : view === "2d" ? (
            <Plan2D floor={selectedFloor} selectedSpaceId={selectedSpaceId} onSelectSpace={selectSpace} />
          ) : (
            <div className="h-[480px] overflow-hidden rounded-xl border border-line">
              <Scene3D
                buildings={model.buildings}
                selectedFloorId={selectedFloorId}
                selectedSpaceId={selectedSpaceId}
                resetSignal={resetSignal}
                onSelectFloor={(fid) => setSelectedFloorId(fid)}
                onSelectSpace={selectSpace}
              />
            </div>
          )}
          <div className="mt-3 rounded-xl border border-line bg-card p-3">
            <StatusLegend statuses={LEGEND} />
          </div>
        </div>

        <div className="lg:col-span-1">
          <SpaceDrawer space={selectedSpace} canManage={canManage} onClose={() => setSelectedSpaceId(null)} />
        </div>
      </div>
    </div>
  );
}

function ViewBtn({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition ${
        active ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
      }`}
    >
      <Icon className="h-4 w-4" /> <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
