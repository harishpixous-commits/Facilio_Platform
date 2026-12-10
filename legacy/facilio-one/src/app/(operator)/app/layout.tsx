import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { AppShell } from "@/components/shell/app-shell";
import { OPERATOR_NAV } from "@/lib/nav";
import { titleCase } from "@/lib/enums";

export default async function OperatorLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  const op = ctx.memberships.find((m) => m.org.kind === "OPERATOR" || m.org.kind === "PLATFORM");
  if (!op) redirect("/login?e=no-operator-access");

  const allowedKeys = OPERATOR_NAV.filter(
    (n) => !n.perm || op.resolver.hasAny(n.perm) || ctx.isPlatform,
  ).map((n) => n.key);

  const hasTenant = ctx.memberships.some((m) => m.org.kind === "TENANT");
  const roleLabel = op.resolver.roleKeys.length ? titleCase(op.resolver.roleKeys[0]) : "Member";

  return (
    <AppShell
      variant="operator"
      allowedKeys={allowedKeys}
      user={{ name: ctx.user.name, email: ctx.user.email, roleLabel, orgName: op.org.name }}
      otherPortalHref={hasTenant ? "/portal" : null}
    >
      {children}
    </AppShell>
  );
}
