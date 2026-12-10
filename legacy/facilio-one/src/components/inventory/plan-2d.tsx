"use client";

import * as React from "react";
import { VISUAL_STATUS_META } from "@/lib/enums";
import type { InventoryFloor } from "@/lib/inventory/viewer-data";

export function Plan2D({
  floor,
  selectedSpaceId,
  onSelectSpace,
}: {
  floor: InventoryFloor | null;
  selectedSpaceId: string | null;
  onSelectSpace: (id: string) => void;
}) {
  if (!floor) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded-xl border border-dashed border-line bg-paper/40 text-sm text-muted">
        Select a floor to view its plan.
      </div>
    );
  }
  const w = floor.width ?? 76;
  const d = floor.depth ?? 36;
  const pad = 4;

  return (
    <div className="rounded-xl border border-line bg-white p-3">
      <svg
        viewBox={`${-w / 2 - pad} ${-d / 2 - pad} ${w + pad * 2} ${d + pad * 2}`}
        className="h-full max-h-[480px] w-full"
        role="img"
        aria-label={`2D plan of ${floor.name}`}
      >
        {/* floor outline */}
        <rect x={-w / 2} y={-d / 2} width={w} height={d} fill="#f7f8f3" stroke="#dfe6dc" strokeWidth={0.4} rx={1.5} />
        {floor.spaces.map((s) => {
          const meta = VISUAL_STATUS_META[s.visual];
          const sw = s.width ?? Math.min(w * 0.4, 18);
          const sd = s.depth ?? Math.min(d * 0.8, 18);
          const x = s.posX - sw / 2;
          const y = s.posY - sd / 2;
          const sel = s.id === selectedSpaceId;
          return (
            <g key={s.id} onClick={() => onSelectSpace(s.id)} style={{ cursor: "pointer" }}>
              <rect
                x={x}
                y={y}
                width={Math.max(sw - 0.6, 1)}
                height={Math.max(sd - 0.6, 1)}
                fill={meta.color}
                fillOpacity={sel ? 0.9 : 0.55}
                stroke={sel ? "#17221e" : meta.color}
                strokeWidth={sel ? 0.9 : 0.3}
                rx={1}
              />
              <text x={s.posX} y={s.posY} textAnchor="middle" dominantBaseline="middle" fontSize={2.2} fill="#17221e" fontWeight={600}>
                {s.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
