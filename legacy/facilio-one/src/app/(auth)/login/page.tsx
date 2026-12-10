import { redirect } from "next/navigation";
import { getAuthContext, landingPathFor } from "@/lib/auth/context";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "no-access": "Your account has no portal access yet. Contact your administrator.",
  "no-operator-access": "This account cannot access the operator console.",
  "no-tenant-access": "This account cannot access the tenant portal.",
};

export default async function LoginPage({ searchParams }: { searchParams: { e?: string } }) {
  const ctx = await getAuthContext();
  if (ctx) redirect(landingPathFor(ctx.memberships));

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Operator console &amp; tenant portal.</p>
      <div className="mt-6">
        <LoginForm initialError={searchParams.e ? ERRORS[searchParams.e] : undefined} />
      </div>
    </div>
  );
}
