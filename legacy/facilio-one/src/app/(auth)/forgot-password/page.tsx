import Link from "next/link";
import { ForgotForm } from "@/components/auth/credential-forms";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">We&apos;ll email a reset link. In development it appears in the Dev Mailbox.</p>
      <div className="mt-6">
        <ForgotForm />
      </div>
      <Link href="/login" className="mt-4 inline-block text-sm text-green hover:underline">
        Back to sign in
      </Link>
    </div>
  );
}
