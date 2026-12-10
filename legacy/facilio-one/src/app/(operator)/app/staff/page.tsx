import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Staff & vendors" };
export default function Page() {
  return (
    <FutureModule
      title="Staff & vendors"
      phase={3}
      description="Operator workforce and service-partner dispatch (not tenant HR)."
      features={[
        "Profiles, skills, certifications, shifts, assigned zones, availability",
        "Dispatch to guards, cleaners, technicians, inspectors, drivers, vendors",
        "Proof of work, GPS/time capture, costs, SLA & supervisor approval",
        "Water-can suppliers and maintenance vendors",
        "Attendance / task completion where enabled",
        "Emergency contacts",
      ]}
    />
  );
}
