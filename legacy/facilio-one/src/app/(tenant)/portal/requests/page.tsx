import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Requests" };
export default function Page() {
  return (
    <FutureModule
      title="Requests & helpdesk"
      phase={3}
      description="Raise and track service requests and complaints."
      features={["Raise complaints against any asset or location", "Category, priority, attachments, preferred visit time", "SLA countdown and status updates", "Comments and escalation", "Satisfaction rating and reopen", "History of all requests"]}
    />
  );
}
