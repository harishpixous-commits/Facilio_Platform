import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Invoices" };
export default function Page() {
  return (
    <FutureModule
      title="Invoices & payments"
      phase={2}
      description="Your rent, service and parking invoices — and how to pay them."
      features={["Recurring rent & service invoices", "Itemised breakdown with GST", "Pay online via Razorpay / PayU", "Receipts and payment history", "Aging and reminders", "Download statements"]}
    />
  );
}
