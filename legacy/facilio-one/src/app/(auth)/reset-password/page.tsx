import Link from "next/link";
import { ResetForm } from "@/components/auth/credential-forms";

export const metadata = { title: "Set new password" };

export default function ResetPasswordPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = searchParams.token ?? "";
  if (!token) {
    return (
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Invalid reset link</h1>
        <p className="mt-2 text-sm text-muted">This link is missing its token. Request a new one.</p>
        <Link href="/forgot-password" className="mt-4 inline-block text-sm text-green hover:underline">
          Request a reset link
        </Link>
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Set a new password</h1>
      <p className="mt-1 text-sm text-muted">Choose a strong password to secure your account.</p>
      <div className="mt-6">
        <ResetForm token={token} />
      </div>
    </div>
  );
}
