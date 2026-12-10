import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Automation" };
export default function Page() {
  return (
    <FutureModule
      title="Automation"
      phase={4}
      description="Rules, workflows and an optional provider-neutral AI layer."
      features={[
        "No-code rules: triggers, conditions and actions",
        "Notification templates, timing and quiet hours",
        "AI summaries, request classification and assignment suggestions",
        "Invoice-anomaly detection and occupancy/revenue forecasting",
        "Renewal-risk and asset-failure prediction",
        "Human approval required for irreversible actions",
      ]}
    />
  );
}
