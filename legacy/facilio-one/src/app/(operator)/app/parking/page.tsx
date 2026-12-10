import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Parking" };
export default function Page() {
  return (
    <FutureModule
      title="Parking"
      phase={2}
      description="Movie-ticket-style slot map, bulk booking and allocation."
      features={[
        "Configurable zones, floors, slot numbering, vehicle & EV/accessible types",
        "2D/3D slot map with clear status colours and legend",
        "Single & bulk selection, zone filters, date-range availability",
        "Server-side locking, hold timers, conflict checks, idempotent confirm",
        "Allocation to tenants, access passes, transfer, release, cancellation",
        "Daily/monthly/yearly/custom parking charges with proration",
      ]}
    />
  );
}
