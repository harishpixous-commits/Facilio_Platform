import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { AppShell } from "@/components/shell/app-shell";
import { TENANT_NAV } from "@/lib/nav";
import { titleCase } from "@/lib/enums";

export default async function TenantLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const t = ctx.memberships.find((m) => m.org.kind === "TENANT");
  if (!t) redirect("/login?e=no-tenant-access");

  const allowedKeys = TENANT_NAV.filter((n) => !n.perm || t.resolver.hasAny(n.perm) || ctx.isPlatform).map((n) => n.key);
  const hasOperator = ctx.memberships.some((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM");
  const roleLabel = t.resolver.roleKeys.length ? titleCase(t.resolver.roleKeys[0].replace("tenant_", "")) : "Member";

  return (
    <AppShell
      variant="tenant"
      allowedKeys={allowedKeys}
      user={{ name: ctx.user.name, email: ctx.user.email, roleLabel, orgName: t.org.name }}
      otherPortalHref={hasOperator ? "/app" : null}
    >
      {children}
    </AppShell>
  );
}
