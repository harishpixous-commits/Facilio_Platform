import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between bg-navy p-10 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="block h-7 w-7 rounded-[9px_9px_9px_2px] bg-orange shadow-[8px_-4px_0_#d9f2df]" />
          <span className="font-extrabold tracking-tight">FACILIO ONE</span>
        </Link>
        <div className="max-w-md">
          <h2 className="text-3xl font-extrabold leading-tight">One operating system for every property.</h2>
          <p className="mt-4 text-white/70">
            Configurable leasing, spatial inventory, pricing and tenant operations — one platform, every property type
            and industry.
          </p>
        </div>
        <p className="text-sm text-white/50">Demo seeds · ELCOT IT Park · Aster Health City</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
