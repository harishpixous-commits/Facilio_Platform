import Link from "next/link";
import { getInvitationByToken } from "@/lib/auth/service";
import { InviteForm } from "@/components/auth/credential-forms";

export const metadata = { title: "Accept invitation" };

export default async function InvitePage({ params }: { params: { token: string } }) {
  const inv = await getInvitationByToken(params.token);

  if (!inv) {
    return (
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Invitation unavailable</h1>
        <p className="mt-2 text-sm text-muted">This invitation is invalid, already used, or has expired.</p>
        <Link href="/login" className="mt-4 inline-block text-sm text-green hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-ink">Join {inv.org.name}</h1>
      <p className="mt-1 text-sm text-muted">
        You&apos;ve been invited as <span className="font-semibold text-ink">{inv.role.name}</span>. Set your password to
        activate your account.
      </p>
      <div className="mt-6">
        <InviteForm token={params.token} email={inv.email} />
      </div>
    </div>
  );
}
