"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Calculator,
  Receipt,
  Route,
  Scale,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { TripStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type TripWorkspaceTab =
  | "itinerary"
  | "expenses"
  | "balances"
  | "settlement";

interface TripWorkspaceNavProps {
  tripId: string;
  tripName: string;
  subtitle: string;
  tripStatus: TripStatus;
  activeTab: TripWorkspaceTab;
  isDemoMode?: boolean;
  connectionStatus?: "connected" | "connecting" | "offline";
  actions?: React.ReactNode;
}

export function TripWorkspaceNav({
  tripId,
  tripName,
  subtitle,
  tripStatus,
  activeTab,
  isDemoMode = false,
  connectionStatus = "offline",
  actions,
}: TripWorkspaceNavProps) {
  const tabs: {
    id: TripWorkspaceTab;
    label: string;
    href: string;
    icon: typeof Route;
    disabled?: boolean;
  }[] = [
    {
      id: "itinerary",
      label: "Itinerary",
      href: `/trips/${tripId}/itinerary`,
      icon: Route,
    },
    {
      id: "expenses",
      label: "Expenses",
      href: `/trips/${tripId}/expenses`,
      icon: Receipt,
      disabled: isDemoMode,
    },
    {
      id: "balances",
      label: "Balances",
      href: `/trips/${tripId}/balances`,
      icon: Scale,
      disabled: isDemoMode,
    },
    {
      id: "settlement",
      label: "Settlement & Report",
      href: `/trips/${tripId}/settlement`,
      icon: Calculator,
      disabled: isDemoMode,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md print:hidden">
      <div className="mx-auto max-w-7xl px-4 pt-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Back to dashboard"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {tripName}
                </h1>
                {isDemoMode ? (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                    Interactive Demo
                  </Badge>
                ) : (
                  <Badge
                    className={
                      tripStatus === "closed"
                        ? "bg-slate-900 text-white"
                        : "bg-teal-50 text-teal-700"
                    }
                  >
                    {tripStatus === "closed" ? "Completed / Closed" : "Active"}
                  </Badge>
                )}
                {!isDemoMode && (
                  <Badge
                    className={
                      connectionStatus === "connected"
                        ? "bg-teal-50 text-teal-700 hover:bg-teal-50"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-100"
                    }
                  >
                    {connectionStatus === "connected" ? (
                      <Wifi className="mr-1 h-3 w-3" aria-hidden="true" />
                    ) : (
                      <WifiOff className="mr-1 h-3 w-3" aria-hidden="true" />
                    )}
                    {connectionStatus === "connected" ? "Live Sync" : "Offline"}
                  </Badge>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>

          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>

        {/* Unified Workspace Tabs */}
        <nav
          aria-label="Trip Workspace Sections"
          className="-mb-px flex gap-1 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            if (tab.disabled) return null;

            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-medium transition sm:text-sm",
                  isActive
                    ? "border-teal-600 text-teal-700"
                    : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
