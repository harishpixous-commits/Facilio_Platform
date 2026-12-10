import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { verifyEmail } from "@/lib/auth/service";

export const metadata = { title: "Verify email" };

export default async function VerifyEmailPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? "";
  const result = token ? await verifyEmail(token) : { ok: false, error: "Missing token." };

  return (
    <div className="text-center">
      {result.ok ? (
        <CheckCircle2 className="mx-auto h-12 w-12 text-green" />
      ) : (
        <XCircle className="mx-auto h-12 w-12 text-status-blocked" />
      )}
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink">
        {result.ok ? "Email verified" : "Verification failed"}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {result.ok ? "Your email address is now confirmed." : result.error}
      </p>
      <Link href="/login" className="mt-5 inline-block text-sm text-green hover:underline">
        Continue to sign in
      </Link>
    </div>
  );
}
