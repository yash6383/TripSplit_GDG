"use client";

import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ExpenseWithSplits,
  PersistedSettlementPlan,
  PersistedSettlementTransaction,
  Trip,
  TripMember,
} from "@/types";
import { formatCurrency } from "@/lib/constants/trip";
import { formatSignedMinor } from "@/lib/balances/balance-format";
import { computeTripAnalytics } from "@/lib/settlement/analytics-engine";
import { generateSettlementPlan } from "@/lib/settlement/settlement-engine";
import {
  buildTripReportCsv,
  downloadCsvFile,
} from "@/lib/settlement/export-report";
import {
  closeTripAndGenerateSettlement,
  reopenTripInSupabase,
  updateSettlementStatusInSupabase,
} from "@/lib/settlement/settlement-service";
import { useTripRealtime } from "@/hooks/useTripRealtime";
import { TripWorkspaceNav } from "@/components/layout/trip-workspace-nav";
import { SettlementCharts } from "@/components/settlement/SettlementCharts";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorDisplay } from "@/components/common/error-display";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface SettlementWorkspaceProps {
  trip: Trip;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  persistedPlan: PersistedSettlementPlan | null;
  currentUserId: string | null;
  isDemoMode?: boolean;
  onReload: () => Promise<void>;
}

export function SettlementWorkspace({
  trip,
  members,
  expenses,
  persistedPlan,
  currentUserId,
  isDemoMode = false,
  onReload,
}: SettlementWorkspaceProps) {
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [updatingTxId, setUpdatingTxId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const handleRemoteChange = useCallback(() => {
    void onReload();
  }, [onReload]);

  const { connectionStatus } = useTripRealtime(
    trip.id,
    !isDemoMode,
    handleRemoteChange
  );

  const currentMember = useMemo(
    () =>
      currentUserId && !isDemoMode
        ? members.find((m) => m.userId === currentUserId) ?? null
        : null,
    [members, currentUserId, isDemoMode]
  );
  const isAdmin = !isDemoMode && currentMember?.role === "admin";
  const isClosed = trip.status === "closed";

  const memberNameMap = useMemo(
    () => new Map(members.map((m) => [m.id, m.displayName])),
    [members]
  );

  const analytics = useMemo(
    () => computeTripAnalytics(trip, members, expenses),
    [trip, members, expenses]
  );

  const computedPlan = useMemo(() => {
    if (analytics.balanceReport.globalNetSumMinor !== 0) return null;
    return generateSettlementPlan(analytics.balanceReport.memberBalances);
  }, [analytics.balanceReport]);

  const activeTransfers = useMemo(() => {
    if (persistedPlan) {
      return persistedPlan.transactions.map((tx) => ({
        fromMemberId: tx.payerMemberId,
        fromName: memberNameMap.get(tx.payerMemberId) ?? "Member",
        toMemberId: tx.receiverMemberId,
        toName: memberNameMap.get(tx.receiverMemberId) ?? "Member",
        amountMinor: tx.amountMinor,
      }));
    }
    return computedPlan?.transfers ?? [];
  }, [persistedPlan, computedPlan, memberNameMap]);

  const settlementStatusSummary = useMemo(() => {
    if (!persistedPlan || persistedPlan.transactions.length === 0) {
      return analytics.totalTripCostMinor === 0
        ? "No expenses"
        : activeTransfers.length === 0
          ? "Fully settled"
          : "Preview (Trip active)";
    }
    const confirmedCount = persistedPlan.transactions.filter(
      (t) => t.status === "CONFIRMED"
    ).length;
    if (confirmedCount === persistedPlan.transactions.length) {
      return "Fully settled";
    }
    if (
      confirmedCount > 0 ||
      persistedPlan.transactions.some((t) => t.status === "PAID")
    ) {
      return "Partially settled";
    }
    return "Awaiting payments";
  }, [persistedPlan, analytics.totalTripCostMinor, activeTransfers.length]);

  const handleCloseTrip = async () => {
    setClosing(true);
    try {
      await closeTripAndGenerateSettlement(trip, members, expenses);
      toast.success("Trip closed and final settlement generated!");
      setConfirmCloseOpen(false);
      await onReload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to close trip."
      );
    } finally {
      setClosing(false);
    }
  };

  const handleReopenTrip = async () => {
    if (
      !window.confirm(
        "Reopen this trip so expenses can be edited? Existing confirmed payments will block overwriting."
      )
    ) {
      return;
    }
    setReopening(true);
    try {
      await reopenTripInSupabase(trip.id);
      toast.success("Trip reopened for editing.");
      await onReload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reopen trip."
      );
    } finally {
      setReopening(false);
    }
  };

  const handleTxStatus = async (
    tx: PersistedSettlementTransaction,
    newStatus: "PAID" | "CONFIRMED" | "DISPUTED"
  ) => {
    setUpdatingTxId(tx.id);
    try {
      await updateSettlementStatusInSupabase(tx.id, newStatus);
      toast.success(`Transfer marked as ${newStatus}`);
      await onReload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to update payment status."
      );
    } finally {
      setUpdatingTxId(null);
    }
  };

  const handleExportCsv = () => {
    try {
      const csv = buildTripReportCsv({
        trip,
        members,
        expenses,
        analytics,
        transfers: activeTransfers,
      });
      const slug = trip.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      downloadCsvFile(`${slug}-tripsplit-report.csv`, csv);
      toast.success("CSV report downloaded");
    } catch {
      toast.error("Failed to generate CSV export");
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const algorithmLabel = persistedPlan
    ? persistedPlan.isOptimal
      ? `Optimal (${persistedPlan.algorithmName})`
      : `Simplified Fallback (${persistedPlan.algorithmName})`
    : computedPlan?.isOptimal
      ? `Optimal (${computedPlan.algorithmName})`
      : "Simplified Fallback";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <TripWorkspaceNav
        tripId={trip.id}
        tripName={trip.name}
        subtitle={`${trip.origin} → ${trip.destination} · ${trip.startDate} to ${trip.endDate}`}
        tripStatus={trip.status}
        activeTab="settlement"
        isDemoMode={isDemoMode}
        connectionStatus={connectionStatus}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrintPdf}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              PDF
            </Button>
            {!isDemoMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onReload()}
                aria-label="Refresh settlement"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            )}
            {isAdmin && !isClosed && !isDemoMode && (
              <Button
                size="sm"
                className="bg-slate-900 text-white hover:bg-slate-800"
                onClick={() => setConfirmCloseOpen(true)}
              >
                <Lock className="mr-1.5 h-3.5 w-3.5" />
                Close Trip &amp; Generate Final Report
              </Button>
            )}
            {isAdmin && isClosed && (
              <Button
                size="sm"
                variant="outline"
                disabled={reopening}
                onClick={() => void handleReopenTrip()}
              >
                <Unlock className="mr-1.5 h-3.5 w-3.5" />
                Reopen Trip
              </Button>
            )}
          </>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
        {analytics.balanceReport.integrityWarnings.length > 0 && (
          <ErrorDisplay
            title="Financial Consistency Errors Detected"
            message={`${analytics.balanceReport.integrityWarnings.join(
              " "
            )} Resolve these in Expenses before closing the trip.`}
          />
        )}

        {/* Section 4: Final Trip Summary KPIs */}
        <section
          aria-label="Final Trip Summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Trip Cost
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-teal-700">
                {formatCurrency(analytics.totalTripCostMinor, trip.currency)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Expenses
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {analytics.totalExpenseCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Participants
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {analytics.participantCount}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Avg / Participant
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatCurrency(
                  analytics.averagePerParticipantMinor,
                  trip.currency
                )}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Transfers Needed
              </p>
              <p className="mt-1 text-xl font-bold text-indigo-700">
                {activeTransfers.length}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Settlement Status
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {settlementStatusSummary}
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Section 12 & 13: Your Trip Settlement & Payment Tracking */}
        <section aria-label="Your Trip Settlement" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Your Trip Settlement
              </h2>
              <p className="text-xs text-slate-500">
                Algorithm: <strong>{algorithmLabel}</strong> &middot;
                Settlement instructions represent external payments; confirmations
                record member acknowledgement, not bank transfers.
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              Outstanding:{" "}
              {formatCurrency(
                persistedPlan?.totalAmountMinor ??
                  computedPlan?.totalAmountMinor ??
                  0,
                trip.currency
              )}
            </Badge>
          </div>

          {persistedPlan && persistedPlan.transactions.length > 0 && (() => {
            const totalTx = persistedPlan.transactions.length;
            const confirmedTx = persistedPlan.transactions.filter(
              (t) => t.status === "CONFIRMED"
            ).length;
            const pct = Math.round((confirmedTx / totalTx) * 100);
            return (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Settlement Progress</span>
                  <span>
                    {confirmedTx} / {totalTx} confirmed ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {analytics.totalExpenseCount === 0 ? (
            <EmptyState
              title="No expenses recorded"
              description="Add shared expenses first to compute balances and optimised settlement instructions."
            />
          ) : activeTransfers.length === 0 ? (
            <Card className="border-emerald-200 bg-emerald-50/60 shadow-none">
              <CardContent className="flex items-center gap-3 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>
                  All member balances are already settled at{" "}
                  {formatCurrency(0, trip.currency)}. Zero transfers required!
                </span>
              </CardContent>
            </Card>
          ) : persistedPlan ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {persistedPlan.transactions.map((tx) => {
                const payerName =
                  memberNameMap.get(tx.payerMemberId) ?? "Member";
                const receiverName =
                  memberNameMap.get(tx.receiverMemberId) ?? "Member";
                const isPayer = currentMember?.id === tx.payerMemberId;
                const isReceiver = currentMember?.id === tx.receiverMemberId;

                return (
                  <Card
                    key={tx.id}
                    className="border-slate-200 bg-white shadow-xs"
                  >
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span>{payerName}</span>
                          <ArrowRight className="h-4 w-4 text-teal-600" />
                          <span>{receiverName}</span>
                        </div>
                        <Badge
                          className={
                            tx.status === "CONFIRMED"
                              ? "bg-emerald-50 text-emerald-700"
                              : tx.status === "PAID"
                                ? "bg-sky-50 text-sky-700"
                                : tx.status === "DISPUTED"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800"
                          }
                        >
                          {tx.status}
                        </Badge>
                      </div>

                      <p className="font-mono text-xl font-bold text-slate-900">
                        {formatCurrency(tx.amountMinor, trip.currency)}
                      </p>

                      {tx.status !== "CONFIRMED" && (
                        <div className="flex flex-wrap gap-2 pt-1 print:hidden">
                          {(isPayer || isAdmin) &&
                            (tx.status === "PENDING" ||
                              tx.status === "DISPUTED") && (
                              <Button
                                size="xs"
                                disabled={updatingTxId === tx.id}
                                onClick={() => void handleTxStatus(tx, "PAID")}
                                className="bg-teal-600 text-white hover:bg-teal-700"
                              >
                                Mark as Paid
                              </Button>
                            )}
                          {(isReceiver || isAdmin) && (
                            <>
                              <Button
                                size="xs"
                                disabled={updatingTxId === tx.id}
                                onClick={() =>
                                  void handleTxStatus(tx, "CONFIRMED")
                                }
                                className="bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                Confirm Receipt
                              </Button>
                              {tx.status !== "DISPUTED" && (
                                <Button
                                  size="xs"
                                  variant="outline"
                                  disabled={updatingTxId === tx.id}
                                  onClick={() =>
                                    void handleTxStatus(tx, "DISPUTED")
                                  }
                                  className="text-rose-700 hover:bg-rose-50"
                                >
                                  Dispute
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-amber-700">
                Preview of optimised transfers. Close the trip to lock expenses
                and persist trackable settlement transactions.
              </p>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {activeTransfers.map((tx, idx) => (
                  <Card
                    key={`${tx.fromMemberId}-${tx.toMemberId}-${idx}`}
                    className="border-slate-200 bg-white shadow-xs"
                  >
                    <CardContent className="space-y-1 p-4">
                      <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
                        <span className="flex items-center gap-2">
                          {tx.fromName}
                          <ArrowRight className="h-4 w-4 text-teal-600" />
                          {tx.toName}
                        </span>
                        <Badge variant="secondary">Preview</Badge>
                      </div>
                      <p className="font-mono text-xl font-bold text-slate-900">
                        {formatCurrency(tx.amountMinor, trip.currency)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Section 6, 7, 8: Recharts Analytics */}
        <SettlementCharts analytics={analytics} currency={trip.currency} />

        {/* Section 5 & 8: Per-Person Paid vs Consumed Table */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-slate-900">
              Per-Person Spending &amp; Paid vs. Consumed Comparison
            </CardTitle>
            <p className="text-xs text-slate-500">
              <strong>Paid</strong> = amount contributed through expenses.{" "}
              <strong>Consumed</strong> = amount allocated via saved splits.{" "}
              <strong>Net Balance</strong> = Paid &minus; Consumed.
            </p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4 text-right">Paid</th>
                  <th className="py-2 pr-4 text-right">Consumed</th>
                  <th className="py-2 pr-4 text-right">Net Balance</th>
                  <th className="py-2 pr-4 text-right">Share %</th>
                  <th className="py-2 text-right">Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.perPersonAnalysis.map((p) => (
                  <tr key={p.memberId}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {p.displayName}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono">
                      {formatCurrency(p.totalPaidMinor, trip.currency)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono">
                      {formatCurrency(p.totalConsumedMinor, trip.currency)}
                    </td>
                    <td
                      className={`py-2.5 pr-4 text-right font-mono font-semibold ${
                        p.netBalanceMinor > 0
                          ? "text-emerald-700"
                          : p.netBalanceMinor < 0
                            ? "text-rose-700"
                            : "text-slate-600"
                      }`}
                    >
                      {formatSignedMinor(p.netBalanceMinor, trip.currency)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-slate-600">
                      {p.consumptionPercentage}%
                    </td>
                    <td className="py-2.5 text-right text-slate-600">
                      {p.participatedExpenseCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Section 6 & 7: Category Details & Daily Summary */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-slate-900">
                Category Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {analytics.categoryBreakdown.map((cat) => (
                <div
                  key={cat.category}
                  className="rounded-lg border border-slate-100 p-2.5 text-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCategory((prev) =>
                        prev === cat.category ? null : cat.category
                      )
                    }
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div>
                      <span className="font-medium text-slate-900">
                        {cat.label}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">
                        ({cat.count} expenses &middot; {cat.percentage}%)
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-slate-900">
                      {formatCurrency(cat.totalMinor, trip.currency)}
                    </span>
                  </button>
                  {selectedCategory === cat.category &&
                    cat.expenses.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600">
                        {cat.expenses.map((e) => (
                          <li
                            key={e.id}
                            className="flex items-center justify-between"
                          >
                            <span>
                              {e.expenseDate.slice(0, 10)} &middot; {e.title}
                            </span>
                            <span className="font-mono">
                              {formatCurrency(e.amountMinor, trip.currency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-slate-900">
                Day-Wise Spending Summary
              </CardTitle>
              {analytics.highestSpendingDay && (
                <p className="text-xs text-slate-500">
                  Highest: Day {analytics.highestSpendingDay.dayNumber} (
                  {formatCurrency(
                    analytics.highestSpendingDay.totalMinor,
                    trip.currency
                  )}
                  ) &middot; Lowest: Day{" "}
                  {analytics.lowestSpendingDay?.dayNumber} (
                  {formatCurrency(
                    analytics.lowestSpendingDay?.totalMinor ?? 0,
                    trip.currency
                  )}
                  )
                </p>
              )}
            </CardHeader>
            <CardContent className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {analytics.dailyTrend.map((day) => (
                <div
                  key={day.date}
                  className="flex items-center justify-between py-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-slate-900">
                      Day {day.dayNumber}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      {day.date} ({day.count} expenses)
                    </span>
                  </div>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatCurrency(day.totalMinor, trip.currency)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Close Trip Confirmation Modal */}
      {confirmCloseOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Close Trip"
        >
          <Card className="w-full max-w-md border-slate-200 bg-white shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Close Trip &amp; Generate Final Report?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-700">
              <p>
                <strong>{trip.name}</strong> ({trip.startDate} to {trip.endDate}
                )
              </p>
              <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
                <li>Members: {members.length}</li>
                <li>Expenses: {analytics.totalExpenseCount}</li>
                <li>
                  Total Cost:{" "}
                  {formatCurrency(analytics.totalTripCostMinor, trip.currency)}
                </li>
                <li>
                  Global Net Sum:{" "}
                  {formatSignedMinor(
                    analytics.balanceReport.globalNetSumMinor,
                    trip.currency
                  )}
                </li>
              </ul>
              <p className="text-xs text-slate-500">
                Closing locks expense edits and persists the optimised
                settlement plan for all members.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="ghost"
                  onClick={() => setConfirmCloseOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  disabled={
                    closing ||
                    analytics.balanceReport.integrityWarnings.length > 0
                  }
                  onClick={() => void handleCloseTrip()}
                  className="bg-slate-900 text-white hover:bg-slate-800"
                >
                  {closing && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  Confirm &amp; Close Trip
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
