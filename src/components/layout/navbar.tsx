"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <BrandLogo />

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
        >
          <Link href="/#features" className="transition hover:text-slate-900">
            Features
          </Link>
          <Link
            href="/trips/demo/itinerary"
            className="transition hover:text-slate-900"
          >
            Live Demo
          </Link>
          <Link href="/dashboard" className="transition hover:text-slate-900">
            Dashboard
          </Link>
          <Link href="/trips" className="transition hover:text-slate-900">
            Trips
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
            Sign in
          </Link>
          <Link
            href="/dashboard"
            className={cn(
              buttonVariants(),
              "bg-teal-600 text-white hover:bg-teal-700"
            )}
          >
            Open Dashboard
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav
            aria-label="Mobile Navigation"
            className="flex flex-col gap-3 text-sm font-medium text-slate-700"
          >
            <Link
              href="/#features"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-2 py-1.5 hover:bg-slate-100"
            >
              Features
            </Link>
            <Link
              href="/trips/demo/itinerary"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-2 py-1.5 hover:bg-slate-100"
            >
              Live Demo
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-2 py-1.5 hover:bg-slate-100"
            >
              Dashboard
            </Link>
            <Link
              href="/trips"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-2 py-1.5 hover:bg-slate-100"
            >
              Trips
            </Link>
            <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className={buttonVariants({ variant: "outline" })}
              >
                Sign in
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  buttonVariants(),
                  "bg-teal-600 text-white hover:bg-teal-700"
                )}
              >
                Open Dashboard
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
