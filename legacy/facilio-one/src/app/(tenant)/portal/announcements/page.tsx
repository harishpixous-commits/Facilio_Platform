import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Announcements" };
export default function Page() {
  return (
    <FutureModule
      title="Announcements"
      phase={3}
      description="Notices and broadcasts from the property operator."
      features={["Operator announcements & notices", "Maintenance and outage alerts", "Emergency broadcasts", "Event notifications", "Read receipts", "Notification preferences"]}
    />
  );
}
