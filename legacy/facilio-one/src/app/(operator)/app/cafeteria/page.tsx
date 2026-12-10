import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Cafeteria" };
export default function Page() {
  return (
    <FutureModule
      title="Cafeteria"
      phase={3}
      description="Canteen stalls managed as leasable commercial units."
      features={[
        "Stall availability and vendor onboarding",
        "Permits, deposit, rent and revenue share",
        "Utility charges and inspections",
        "Hygiene documents and complaints",
        "Invoices, renewals and closure",
        "Reuses the same inventory & pricing core as offices",
      ]}
    />
  );
}
