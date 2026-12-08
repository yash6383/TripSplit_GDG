import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <BrandLogo />
          <p className="text-xs text-slate-500">
            Built for GDG IIT Patna &times; Hack2Skill &middot; Collaborative Group
            Trip Planner &amp; Smart Settlement
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-sm text-slate-600">
          <Link href="/dashboard" className="hover:text-slate-900">
            Dashboard
          </Link>
          <Link href="/trips" className="hover:text-slate-900">
            Trips
          </Link>
          <Link href="/login" className="hover:text-slate-900">
            Sign in
          </Link>
        </div>
      </div>
    </footer>
  );
}
