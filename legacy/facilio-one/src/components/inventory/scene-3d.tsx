"use client";

import * as React from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Text, Html } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { VISUAL_STATUS_META } from "@/lib/enums";
import type { InventoryBuilding } from "@/lib/inventory/viewer-data";

const FLOOR_H = 6;
const SLAB_H = 4;

type Props = {
  buildings: InventoryBuilding[];
  selectedFloorId: string | null;
  selectedSpaceId: string | null;
  resetSignal: number;
  onSelectFloor: (floorId: string, buildingId: string) => void;
  onSelectSpace: (spaceId: string) => void;
};

function CameraRig({ resetSignal }: { resetSignal: number }) {
  const ref = React.useRef<OrbitControlsImpl>(null);
  React.useEffect(() => {
    ref.current?.reset();
  }, [resetSignal]);
  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      minDistance={30}
      maxDistance={400}
      maxPolarAngle={Math.PI / 2.05}
      target={[0, 8, 0]}
    />
  );
}

function BuildingMesh({
  b,
  selectedFloorId,
  selectedSpaceId,
  onSelectFloor,
  onSelectSpace,
}: {
  b: InventoryBuilding;
  selectedFloorId: string | null;
  selectedSpaceId: string | null;
  onSelectFloor: (floorId: string, buildingId: string) => void;
  onSelectSpace: (spaceId: string) => void;
}) {
  const [hoverFloor, setHoverFloor] = React.useState<string | null>(null);
  const w = b.width ?? 40;
  const d = b.depth ?? 30;
  const selectedFloor = b.floors.find((f) => f.id === selectedFloorId);

  return (
    <group position={[b.posX, 0, b.posY]}>
      <Text position={[0, b.floors.length * FLOOR_H + 5, 0]} fontSize={4} color="#17221e" anchorX="center">
        {b.code}
      </Text>

      {b.floors.map((f) => {
        const y = f.level * FLOOR_H + SLAB_H / 2;
        const isSel = f.id === selectedFloorId;
        const isHover = f.id === hoverFloor;
        const maint = f.status === "under_maintenance";
        const color = isSel ? "#1d6b4f" : maint ? "#8a6d3b" : isHover ? "#2c8a68" : "#c9d6cf";
        return (
          <mesh
            key={f.id}
            position={[0, y, 0]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectFloor(f.id, b.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoverFloor(f.id);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              setHoverFloor(null);
              document.body.style.cursor = "default";
            }}
          >
            <boxGeometry args={[w, SLAB_H, d]} />
            <meshStandardMaterial color={color} transparent opacity={isSel ? 0.35 : 0.9} />
          </mesh>
        );
      })}

      {/* Selected floor's space tiles */}
      {selectedFloor
        ? selectedFloor.spaces.map((s) => {
            const meta = VISUAL_STATUS_META[s.visual];
            const isSel = s.id === selectedSpaceId;
            const tileW = s.width ?? Math.min(w * 0.4, 20);
            const tileD = s.depth ?? Math.min(d * 0.8, 20);
            const baseY = selectedFloor.level * FLOOR_H + SLAB_H + 0.5;
            return (
              <mesh
                key={s.id}
                position={[s.posX, isSel ? baseY + 1.5 : baseY, s.posY]}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSpace(s.id);
                }}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => (document.body.style.cursor = "default")}
              >
                <boxGeometry args={[Math.max(tileW - 1, 2), isSel ? 3 : 1.6, Math.max(tileD - 1, 2)]} />
                <meshStandardMaterial
                  color={meta.color}
                  emissive={isSel ? meta.color : "#000000"}
                  emissiveIntensity={isSel ? 0.5 : 0}
                />
                {isSel ? (
                  <Html position={[0, 4, 0]} center distanceFactor={120}>
                    <div className="whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[10px] font-semibold text-white shadow">
                      {s.name}
                    </div>
                  </Html>
                ) : null}
              </mesh>
            );
          })
        : null}
    </group>
  );
}

export default function Scene3D({ buildings, selectedFloorId, selectedSpaceId, resetSignal, onSelectFloor, onSelectSpace }: Props) {
  return (
    <Canvas camera={{ position: [90, 100, 130], fov: 45 }} dpr={[1, 1.75]}>
      <color attach="background" args={["#eef2ec"]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[60, 120, 40]} intensity={1.1} />
      <directionalLight position={[-60, 60, -40]} intensity={0.4} />
      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[500, 500]} />
        <meshStandardMaterial color="#e3ebe2" />
      </mesh>
      <gridHelper args={[500, 50, "#cdd8cf", "#dbe4dc"]} position={[0, 0.02, 0]} />

      {buildings.map((b) => (
        <BuildingMesh
          key={b.id}
          b={b}
          selectedFloorId={selectedFloorId}
          selectedSpaceId={selectedSpaceId}
          onSelectFloor={onSelectFloor}
          onSelectSpace={onSelectSpace}
        />
      ))}

      <CameraRig resetSignal={resetSignal} />
    </Canvas>
  );
}
