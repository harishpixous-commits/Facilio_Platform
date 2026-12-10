import { FutureModule } from "@/components/shell/future-module";
export const metadata = { title: "Billing" };
export default function Page() {
  return (
    <FutureModule
      title="Billing"
      phase={2}
      description="Recurring invoices, payments, reconciliation and financial exports."
      features={[
        "Recurring & one-time invoices from the effective rate-card version",
        "Proration, taxes, credits, deposits, escalation applied automatically",
        "Razorpay & PayU adapters (checkout, webhook verification, idempotency)",
        "Receipts, credit notes, aging, reminders & failed-payment retry",
        "Reconciliation, refunds and financial exports",
        "12/24-month revenue forecasting (engine already implemented)",
      ]}
    />
  );
}
