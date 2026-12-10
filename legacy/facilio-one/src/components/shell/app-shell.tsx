"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, LogOut, ChevronDown, ArrowLeftRight } from "lucide-react";
import { OPERATOR_NAV, TENANT_NAV, OPERATOR_SECTIONS, TENANT_SECTIONS, type NavItem } from "@/lib/nav";
import { logoutAction } from "@/lib/auth/actions";
import { cn, initials } from "@/lib/utils";

export type ShellUser = { name: string; email: string; roleLabel: string; orgName: string };

export function AppShell({
  variant,
  allowedKeys,
  user,
  otherPortalHref,
  children,
}: {
  variant: "operator" | "tenant";
  allowedKeys: string[];
  user: ShellUser;
  otherPortalHref?: string | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const nav = variant === "operator" ? OPERATOR_NAV : TENANT_NAV;
  const sections = variant === "operator" ? OPERATOR_SECTIONS : TENANT_SECTIONS;
  const items = nav.filter((n) => allowedKeys.includes(n.key));

  React.useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-card lg:flex">
        <SidebarInner items={items} sections={sections} pathname={pathname} orgName={user.orgName} variant={variant} />
      </aside>

      {/* Mobile drawer */}
      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col border-r border-line bg-card">
            <SidebarInner items={items} sections={sections} pathname={pathname} orgName={user.orgName} variant={variant} onClose={() => setOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/80 px-4 backdrop-blur">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="lg:hidden flex items-center gap-2">
            <span className="block h-6 w-6 rounded-[8px_8px_8px_2px] bg-orange" />
            <span className="text-sm font-extrabold text-green">FACILIO ONE</span>
          </div>
          <span className="ml-auto hidden text-sm text-muted sm:block">{user.orgName}</span>
          <UserMenu user={user} otherPortalHref={otherPortalHref} />
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

function SidebarInner({
  items,
  sections,
  pathname,
  orgName,
  variant,
  onClose,
}: {
  items: NavItem[];
  sections: string[];
  pathname: string;
  orgName: string;
  variant: "operator" | "tenant";
  onClose?: () => void;
}) {
  return (
    <>
      <div className="flex h-14 items-center gap-2.5 border-b border-line px-4">
        <Link href={variant === "operator" ? "/app" : "/portal"} className="flex items-center gap-2.5">
          <span className="block h-7 w-7 rounded-[9px_9px_9px_2px] bg-orange shadow-[8px_-4px_0_#d9f2df]" />
          <span className="font-extrabold tracking-tight text-green">FACILIO ONE</span>
        </Link>
        {onClose ? (
          <button className="ml-auto" onClick={onClose} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        ) : (
          <span className="ml-auto rounded-full bg-mint/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green">
            {variant === "operator" ? "Operator" : "Tenant"}
          </span>
        )}
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
        {sections.map((section) => {
          const secItems = items.filter((i) => i.section === section);
          if (!secItems.length) return null;
          return (
            <div key={section}>
              <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted/70">{section}</p>
              <div className="space-y-0.5">
                {secItems.map((item) => {
                  const active = item.href === (variant === "operator" ? "/app" : "/portal")
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition",
                        active ? "bg-mint/70 text-green" : "text-ink/80 hover:bg-paper",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", active ? "text-green" : "text-muted")} />
                      <span className="truncate">{item.label}</span>
                      {item.phase > 1 ? (
                        <span className="ml-auto rounded-full border border-line bg-paper px-1.5 py-0.5 text-[9px] font-bold text-muted">
                          P{item.phase}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t border-line p-3 text-[11px] text-muted">
        <span className="line-clamp-1">{orgName}</span>
      </div>
    </>
  );
}

function UserMenu({ user, otherPortalHref }: { user: ShellUser; otherPortalHref?: string | null }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-2.5 transition hover:border-green/40"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
          {initials(user.name)}
        </span>
        <span className="hidden text-sm font-medium text-ink sm:block">{user.name.split(" ")[0]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </button>
      {open ? (
        <div className="absolute right-0 mt-2 w-60 rounded-xl border border-line bg-card p-1.5 shadow-float">
          <div className="px-2.5 py-2">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="mt-1 inline-block rounded-full bg-mint/60 px-2 py-0.5 text-[10px] font-bold text-green">{user.roleLabel}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          {otherPortalHref ? (
            <Link href={otherPortalHref} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink hover:bg-paper">
              <ArrowLeftRight className="h-4 w-4 text-muted" /> Switch portal
            </Link>
          ) : null}
          <form action={logoutAction}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-ink hover:bg-paper">
              <LogOut className="h-4 w-4 text-muted" /> Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
