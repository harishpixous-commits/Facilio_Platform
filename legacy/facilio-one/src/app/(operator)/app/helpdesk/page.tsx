import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Helpdesk" };
export default function Page() {
  return (
    <FutureModule
      title="Helpdesk"
      phase={3}
      description="Service requests, incidents and facility operations."
      features={[
        "Configurable queues, categories, priorities and SLAs",
        "Business hours, escalation and assignment rules",
        "Visitor pre-registration, passes, delivery/vendor entry",
        "Announcements, notices and broadcast messages",
        "Utilities & common-area logs (meters, housekeeping, inspections)",
        "Knowledge articles and satisfaction ratings",
      ]}
    />
  );
}
