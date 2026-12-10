import Link from "next/link";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="block h-7 w-7 rounded-[9px_9px_9px_2px] bg-orange shadow-[8px_-4px_0_#d9f2df]" />
            <span className="font-extrabold tracking-tight text-green">FACILIO ONE</span>
          </Link>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <Link href="/apply/track" className="text-muted hover:text-ink">Track application</Link>
            <Link href="/login" className="rounded-full border border-line bg-card px-3.5 py-1.5 font-semibold text-ink hover:border-green hover:text-green">
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </div>
  );
}
