import Link from "next/link";
import { ArrowLeft, ArrowRight, Route } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { EmptyState } from "@/components/common/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function TripsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Trips</h1>
            <p className="text-sm text-slate-600">
              Manage your collaborative trips from the Dashboard or explore the
              interactive multi-stop demo.
            </p>
          </div>
          <Link
            href="/dashboard"
            className={buttonVariants({ variant: "outline" })}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </div>

        <EmptyState
          icon={<Route className="h-6 w-6" aria-hidden="true" />}
          title="Open Dashboard or Interactive Demo"
          description="Create a new trip, join via invite code on the Dashboard, or test the multi-stop route planner in the Demo Workspace."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants(),
                  "bg-teal-600 text-white hover:bg-teal-700"
                )}
              >
                Go to Dashboard
              </Link>
              <Link
                href="/trips/demo/itinerary"
                className={buttonVariants({ variant: "outline" })}
              >
                Demo Route Planner
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          }
        />
      </main>
      <Footer />
    </div>
  );
}
