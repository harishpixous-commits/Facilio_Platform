import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Parking" };
export default function Page() {
  return (
    <FutureModule
      title="Parking"
      phase={2}
      description="View and manage your company's parking allocation."
      features={["Your allocated slots and zones", "Assign slots to vehicles / employees", "Request additional or visitor parking", "Passes and access", "Monthly parking charges", "Release and transfer slots"]}
    />
  );
}
