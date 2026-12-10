import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Assets" };
export default function Page() {
  return (
    <FutureModule
      title="Assets"
      phase={3}
      description="Asset registry, lifecycle, QR/scan and chain-of-custody."
      features={[
        "Asset tag/QR/barcode, serial, model, vendor, warranty, AMC, depreciation",
        "Scan-to-view, transfer, check-in/out, bulk import, spare parts",
        "Condition, criticality, energy data, documents & current location",
        "Assigned tenant/zone and full lifecycle status",
        "Calibration, disposal and vendor history",
        "Feeds preventive maintenance and complaints",
      ]}
    />
  );
}
