import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireOperator } from "@/lib/auth/context";
import { getPropertyOptions } from "@/lib/properties/queries";
import { PageHeader } from "@/components/ui/page-header";
import { PropertyForm } from "@/components/properties/property-form";

export const metadata = { title: "New property" };

export default async function NewPropertyPage() {
  const op = await requireOperator();
  if (!op.resolver.can("property:create")) {
    return <p className="text-sm text-muted">You don&apos;t have permission to create properties.</p>;
  }
  const { types, industries } = await getPropertyOptions();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/app/properties" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Properties
      </Link>
      <PageHeader title="New property" description="Create a property, pick its type and industries. You can add buildings, floors and spaces next." />
      <PropertyForm types={types} industries={industries} />
    </div>
  );
}
