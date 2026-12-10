import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Reports" };
export default function Page() {
  return (
    <FutureModule
      title="Reports"
      phase={3}
      description="Operator analytics, saved views and scheduled exports."
      features={[
        "Occupancy, vacancy, rent roll, recurring revenue & collections",
        "Overdue aging, forecasts and contract expiries",
        "Parking utilisation, cafeteria income, cost by vendor/asset",
        "Maintenance MTBF/MTTR, request SLA & satisfaction",
        "Filters, saved views, CSV/XLSX/PDF export, drill-through",
        "Report builder over approved metrics with row-level permissions",
      ]}
    />
  );
}
