import Link from "next/link";

/**
 * Public landing / portal chooser. The three real entry points into the
 * platform: operator & tenant sign-in, and the public onboarding flow.
 */
export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-mint/60 via-paper to-orange/10">
      <div className="mx-auto flex max-w-5xl flex-col px-6 py-10">
        <header className="flex items-center gap-3">
          <span className="block h-8 w-8 rounded-[10px_10px_10px_2px] bg-orange shadow-[9px_-5px_0_#d9f2df]" />
          <span className="text-lg font-extrabold tracking-tight text-green">
            FACILIO ONE
          </span>
        </header>

        <section className="mt-16 max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-green">
            Configurable property operations platform
          </p>
          <h1 className="mt-4 text-5xl font-extrabold leading-[0.98] tracking-tight text-ink sm:text-6xl">
            One operating system for every property.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Discover, configure, lease, operate and monetise every usable space
            and service from a single system — driven by configuration, not code.
          </p>
        </section>

        <section className="mt-12 grid gap-4 sm:grid-cols-3">
          <PortalCard
            href="/login"
            title="Operator console"
            body="Configure properties, inventory, pricing and leasing. Review applications and manage tenants."
            cta="Operator sign in"
            primary
          />
          <PortalCard
            href="/apply"
            title="Find a space"
            body="Browse live availability, get an instant itemised estimate, and apply to lease — no account needed to start."
            cta="Browse & apply"
          />
          <PortalCard
            href="/login"
            title="Tenant portal"
            body="Manage your company, users, leased spaces, documents and expansion requests."
            cta="Tenant sign in"
          />
        </section>

        <section className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["1", "core platform"],
            ["20+", "property templates"],
            ["18", "industry profiles"],
            ["3", "primary portals"],
          ].map(([n, label]) => (
            <div
              key={label}
              className="rounded-2xl border border-line bg-card/70 px-4 py-3"
            >
              <div className="text-2xl font-extrabold leading-none text-ink">
                {n}
              </div>
              <div className="mt-1 text-xs text-muted">{label}</div>
            </div>
          ))}
        </section>

        <footer className="mt-auto pt-16 text-sm text-muted">
          Configurable core, not a vertical clone · Demo seeds: ELCOT IT Park
          (Coimbatore) &amp; a multi-block Hospital.
        </footer>
      </div>
    </main>
  );
}

function PortalCard({
  href,
  title,
  body,
  cta,
  primary,
}: {
  href: string;
  title: string;
  body: string;
  cta: string;
  primary?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-card p-5 shadow-card">
      <h2 className="text-base font-bold text-ink">{title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{body}</p>
      <Link
        href={href}
        className={[
          "mt-4 inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold transition",
          primary
            ? "bg-green text-white hover:bg-green-soft"
            : "border border-line bg-card text-ink hover:border-green hover:text-green",
        ].join(" ")}
      >
        {cta}
      </Link>
    </div>
  );
}
