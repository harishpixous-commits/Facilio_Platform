import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Contracts" };
export default function Page() {
  return (
    <FutureModule
      title="Contracts"
      phase={2}
      description="Lease contracts, e-signature, renewals, notices and early termination."
      features={[
        "Contract terms generated from the approved application & rate card",
        "E-signature integration with audit trail",
        "Deposits, renewals, notices, early termination & transfers",
        "Add-on services and expansion addenda",
        "Move-in / move-out inspection & handover",
        "Versioned, immutable signed documents",
      ]}
    />
  );
}
