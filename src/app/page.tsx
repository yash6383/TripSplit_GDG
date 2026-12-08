import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  MapPin,
  Receipt,
  Route,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const CORE_PILLARS = [
  {
    step: "01",
    title: "Plan",
    description:
      "Build multi-stop itineraries with intermediate cities, arrival times, notes, and transport modes per leg.",
    icon: Route,
    accent: "bg-teal-50 text-teal-600",
  },
  {
    step: "02",
    title: "Collaborate",
    description:
      "Invite friends via link or join code. Handle late joiners and early leavers with Admin controls.",
    icon: Users,
    accent: "bg-sky-50 text-sky-600",
  },
  {
    step: "03",
    title: "Track",
    description:
      "Log equal, exact, or fixed upfront expenses with deterministic minor-unit rounding and live balances.",
    icon: Receipt,
    accent: "bg-indigo-50 text-indigo-600",
  },
  {
    step: "04",
    title: "Settle",
    description:
      "Close the trip for category charts, daily spending trends, and a minimised debt settlement plan.",
    icon: Calculator,
    accent: "bg-emerald-50 text-emerald-600",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar />

      <main id="main-content" className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-teal-50/50 via-white to-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="mx-auto max-w-3xl text-center">
              <Badge className="mb-4 bg-teal-50 text-teal-700 hover:bg-teal-50">
                GDG IIT Patna &times; Hack2Skill &middot; TripSplit
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                Plan Together. Travel Together.{" "}
                <span className="text-teal-600">Split Fairly.</span>
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                Plan group trips, organize multiple destinations, track shared
                expenses with late-joiner accuracy, and settle payments without
                confusion.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/trips/demo/itinerary"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "w-full bg-teal-600 text-white hover:bg-teal-700 sm:w-auto"
                  )}
                >
                  Try Live Demo
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/dashboard"
                  className={cn(
                    buttonVariants({ size: "lg", variant: "outline" }),
                    "w-full sm:w-auto"
                  )}
                >
                  Open Dashboard
                </Link>
                <Link
                  href="/#features"
                  className={cn(
                    buttonVariants({ size: "lg", variant: "ghost" }),
                    "w-full sm:w-auto"
                  )}
                >
                  Explore Features
                </Link>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-teal-600" />
                  Multi-stop &amp; multi-mode routes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-teal-600" />
                  Late-joiner &amp; early-leaver rules
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                  Deterministic integer rounding
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Four Feature Cards */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything a real group trip needs
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Designed for real-world journeys where stops change mid-trip and
              friends join or leave along the way.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Card
                  key={pillar.title}
                  className="border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md"
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${pillar.accent}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        {pillar.step}
                      </span>
                    </div>
                    <CardTitle className="pt-3 text-lg text-slate-900">
                      {pillar.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-sm leading-relaxed text-slate-600">
                      {pillar.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How It Works */}
        <section className="border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                How TripSplit works
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Built for real group trips—from first route draft to final
                settlement.
              </p>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    1. Multi-Stop Route &amp; Modes
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600">
                  Add unlimited intermediate stops, reorder anytime, and pick
                  driving, cycling, walking, bus, train, or flight per leg.
                </CardContent>
              </Card>
              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    2. Late-Joiner Safe Splitting
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600">
                  Members joining mid-trip or leaving early are automatically
                  scoped by their membership window with exact integer rounding.
                </CardContent>
              </Card>
              <Card className="border-slate-200 bg-white shadow-xs">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">
                    3. Minimum-Transfer Settlement
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600">
                  Close the trip for category &amp; daily spending charts plus
                  an exact Bitmask DP settlement plan with CSV/PDF export.
                </CardContent>
              </Card>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
