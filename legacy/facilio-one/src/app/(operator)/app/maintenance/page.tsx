import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Maintenance" };
export default function Page() {
  return (
    <FutureModule
      title="Maintenance"
      phase={3}
      description="Preventive plans and corrective work orders."
      features={[
        "PM plans by calendar, meter, usage, season or manufacturer instruction",
        "Auto-created work orders with technician/vendor assignment",
        "Checklists, photos, parts, labour, readings & sign-off",
        "Complaint → assignment → visit → resolution → closure flow",
        "SLA countdowns and automatic escalation",
        "Asset history, MTBF/MTTR analytics",
      ]}
    />
  );
}
