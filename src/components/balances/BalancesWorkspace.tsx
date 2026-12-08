"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Eye,
  RefreshCw,
  Scale,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { ExpenseWithSplits, Trip, TripMember } from "@/types";
import type { MemberFinancialPosition } from "@/lib/balances/balance-types";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import {
  formatBalanceStatusLabel,
  formatSignedMinor,
} from "@/lib/balances/balance-format";
import { formatCurrency } from "@/lib/constants/trip";
import { useTripRealtime } from "@/hooks/useTripRealtime";
import { TripWorkspaceNav } from "@/components/layout/trip-workspace-nav";
import { BalanceCharts } from "@/components/balances/BalanceCharts";
import { MemberBreakdownModal } from "@/components/balances/MemberBreakdownModal";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorDisplay } from "@/components/common/error-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface BalancesWorkspaceProps {
  trip: Trip;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  lastUpdatedIso: string;
  isDemoMode?: boolean;
  onReload: () => Promise<void>;
}

type StatusFilter = "all" | "OWED" | "OWES" | "SETTLED" | "active" | "left";
type SortOption =
  | "highest_positive"
  | "highest_owed"
  | "highest_paid"
  | "highest_consumed"
  | "alphabetical";

export function BalancesWorkspace({
  trip,
  members,
  expenses,
  lastUpdatedIso,
  isDemoMode = false,
  onReload,
}: BalancesWorkspaceProps) {
  const [asOfDateLocal, setAsOfDateLocal] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("highest_positive");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  const handleRemoteChange = useCallback(() => {
    void onReload();
  }, [onReload]);

  const { connectionStatus } = useTripRealtime(
    trip.id,
    !isDemoMode,
    handleRemoteChange
  );

  const asOfDateIso = useMemo(() => {
    if (!asOfDateLocal) return null;
    const parsed = new Date(asOfDateLocal);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }, [asOfDateLocal]);

  const report = useMemo(
    () =>
      calculateTripBalances({
        tripId: trip.id,
        members,
        expenses,
        asOfDate: asOfDateIso,
      }),
    [trip.id, members, expenses, asOfDateIso]
  );

  const filteredBalances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = report.memberBalances.filter((mb) => {
      if (q && !mb.displayName.toLowerCase().includes(q)) return false;
      if (
        (statusFilter === "OWED" ||
          statusFilter === "OWES" ||
          statusFilter === "SETTLED") &&
        mb.balanceStatus !== statusFilter
      ) {
        return false;
      }
      if (statusFilter === "active" && mb.memberStatus !== "active") {
        return false;
      }
      if (statusFilter === "left" && mb.memberStatus !== "left") {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "highest_positive") {
        return b.netBalanceMinor - a.netBalanceMinor;
      }
      if (sortBy === "highest_owed") {
        return a.netBalanceMinor - b.netBalanceMinor;
      }
      if (sortBy === "highest_paid") {
        return b.totalPaidMinor - a.totalPaidMinor;
      }
      if (sortBy === "highest_consumed") {
        return b.totalConsumedMinor - a.totalConsumedMinor;
      }
      return a.displayName.localeCompare(b.displayName);
    });

    return list;
  }, [report.memberBalances, searchQuery, statusFilter, sortBy]);

  const owedMembers = useMemo(
    () => filteredBalances.filter((m) => m.balanceStatus === "OWED"),
    [filteredBalances]
  );
  const owingMembers = useMemo(
    () => filteredBalances.filter((m) => m.balanceStatus === "OWES"),
    [filteredBalances]
  );
  const settledMembers = useMemo(
    () => filteredBalances.filter((m) => m.balanceStatus === "SETTLED"),
    [filteredBalances]
  );

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  const renderBalanceCard = (mb: MemberFinancialPosition) => {
    const initials = mb.displayName
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    return (
      <Card
        key={mb.memberId}
        className="border-slate-200 bg-white shadow-xs transition hover:border-teal-200"
      >
        <CardContent className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                {initials || "M"}
              </span>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-semibold text-slate-900">
                    {mb.displayName}
                  </h3>
                  {mb.memberStatus === "left" && (
                    <Badge
                      variant="secondary"
                      className="bg-amber-100 text-[10px] text-amber-800"
                    >
                      Left
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {formatBalanceStatusLabel(
                    mb.balanceStatus,
                    mb.netBalanceMinor,
                    trip.currency
                  )}
                </p>
              </div>
            </div>

            <Badge
              className={
                mb.balanceStatus === "OWED"
                  ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                  : mb.balanceStatus === "OWES"
                    ? "bg-rose-50 text-rose-700 hover:bg-rose-50"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-100"
              }
            >
              {mb.balanceStatus}
            </Badge>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
            <div>
              <p className="text-slate-500">Paid</p>
              <p className="font-mono font-semibold text-slate-900">
                {formatCurrency(mb.totalPaidMinor, trip.currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Consumed</p>
              <p className="font-mono font-semibold text-slate-900">
                {formatCurrency(mb.totalConsumedMinor, trip.currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Net</p>
              <p
                className={`font-mono font-bold ${
                  mb.netBalanceMinor > 0
                    ? "text-emerald-700"
                    : mb.netBalanceMinor < 0
                      ? "text-rose-700"
                      : "text-slate-700"
                }`}
              >
                {formatSignedMinor(mb.netBalanceMinor, trip.currency)}
              </p>
            </div>
          </div>

          <Button
            size="xs"
            variant="outline"
            className="w-full"
            onClick={() => setSelectedMemberId(mb.memberId)}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            View Financial Breakdown
          </Button>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <TripWorkspaceNav
        tripId={trip.id}
        tripName={trip.name}
        subtitle={`Last updated: ${new Date(lastUpdatedIso).toLocaleTimeString()}${
          asOfDateIso
            ? ` · Historical cutoff: ${new Date(asOfDateIso).toLocaleString()}`
            : ""
        }`}
        tripStatus={trip.status}
        activeTab="balances"
        isDemoMode={isDemoMode}
        connectionStatus={connectionStatus}
        actions={
          !isDemoMode ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => void onReload()}
              aria-label="Refresh balances"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          ) : undefined
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
        {report.integrityWarnings.length > 0 && (
          <ErrorDisplay
            title="Financial Integrity Warnings"
            message={report.integrityWarnings.join(" ")}
          />
        )}

        {/* 5 Summary Cards */}
        <section
          aria-label="Balance Summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Expenses
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatCurrency(report.totalExpensesMinor, trip.currency)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Paid
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-700">
                {formatCurrency(report.totalPaidMinor, trip.currency)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Consumed
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatCurrency(report.totalConsumedMinor, trip.currency)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Members Owed
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {report.owedCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Members Who Owe
              </p>
              <p className="mt-1 text-xl font-bold text-rose-700">
                {report.owesCount}
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Global Net Zero Invariant + Historical As-Of Filter */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-2 text-xs">
              <Scale className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span className="text-slate-600">
                Global Net Invariant (Paid &minus; Consumed):
              </span>
              <Badge className="bg-teal-50 font-mono text-teal-700 hover:bg-teal-50">
                {formatSignedMinor(report.globalNetSumMinor, trip.currency)}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="as-of-date"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                Balance as of:
              </label>
              <input
                id="as-of-date"
                type="datetime-local"
                value={asOfDateLocal}
                onChange={(e) => setAsOfDateLocal(e.target.value)}
                className="h-8 rounded-md border border-slate-200 px-2 text-xs"
              />
              {asOfDateLocal && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => setAsOfDateLocal("")}
                >
                  Reset to Current
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recharts Visualizations */}
        <BalanceCharts
          memberBalances={report.memberBalances}
          currency={trip.currency}
        />

        {/* Filters, Search & Sort */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search member by name..."
                  aria-label="Search members"
                  className="h-9 w-full rounded-lg border border-slate-200 pr-3 pl-9 text-sm"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort members"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
              >
                <option value="highest_positive">Highest Positive</option>
                <option value="highest_owed">Highest Owed</option>
                <option value="highest_paid">Highest Paid</option>
                <option value="highest_consumed">Highest Consumption</option>
                <option value="alphabetical">Alphabetical (A-Z)</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All Members" },
                  { id: "OWED", label: "Owed" },
                  { id: "OWES", label: "Owes" },
                  { id: "SETTLED", label: "Settled" },
                  { id: "active", label: "Active" },
                  { id: "left", label: "Left" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    statusFilter === tab.id
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {filteredBalances.length === 0 ? (
          <EmptyState
            title="No matching members"
            description="Adjust your filters or add expenses to see member financial positions."
          />
        ) : (
          <div className="space-y-6">
            {/* Section A: People Who Are Owed */}
            {owedMembers.length > 0 && (
              <section aria-label="People Who Are Owed" className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-emerald-700">
                  <TrendingUp className="h-4 w-4" aria-hidden="true" />
                  People Who Are Owed ({owedMembers.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owedMembers.map(renderBalanceCard)}
                </div>
              </section>
            )}

            {/* Section B: People Who Owe */}
            {owingMembers.length > 0 && (
              <section aria-label="People Who Owe" className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-rose-700">
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                  People Who Owe ({owingMembers.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {owingMembers.map(renderBalanceCard)}
                </div>
              </section>
            )}

            {/* Section C: Settled Members */}
            {settledMembers.length > 0 && (
              <section aria-label="Settled Members" className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Settled Members ({settledMembers.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {settledMembers.map(renderBalanceCard)}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {selectedMember && (
        <MemberBreakdownModal
          tripId={trip.id}
          currency={trip.currency}
          member={selectedMember}
          members={members}
          expenses={expenses}
          asOfDate={asOfDateIso}
          onClose={() => setSelectedMemberId(null)}
        />
      )}
    </div>
  );
}
