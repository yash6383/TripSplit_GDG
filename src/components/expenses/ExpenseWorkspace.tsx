"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Calendar,
  Edit3,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ExpenseCategory,
  ExpenseType,
  ExpenseWithSplits,
  Trip,
  TripMember,
} from "@/types";
import {
  EXPENSE_CATEGORIES,
  formatCurrency,
} from "@/lib/constants/trip";
import { deleteExpenseInSupabase } from "@/lib/expenses/expense-service";
import { calculateTripBalances } from "@/lib/balances/balance-calculator";
import { formatSignedMinor } from "@/lib/balances/balance-format";
import { useTripRealtime } from "@/hooks/useTripRealtime";
import { TripWorkspaceNav } from "@/components/layout/trip-workspace-nav";
import { ExpenseFormModal } from "@/components/expenses/ExpenseFormModal";
import { MemberLifecyclePanel } from "@/components/expenses/MemberLifecyclePanel";
import { EmptyState } from "@/components/common/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ExpenseWorkspaceProps {
  trip: Trip;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  currentUserId: string | null;
  isDemoMode?: boolean;
  onReload: () => Promise<void>;
}

type SortOption = "newest" | "oldest" | "highest" | "lowest";

export function ExpenseWorkspace({
  trip,
  members,
  expenses,
  currentUserId,
  isDemoMode = false,
  onReload,
}: ExpenseWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | "all">(
    "all"
  );
  const [typeFilter, setTypeFilter] = useState<ExpenseType | "all">("all");
  const [payerFilter, setPayerFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] =
    useState<ExpenseWithSplits | null>(null);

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
  const isTripActive = trip.status === "active";

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = expenses.filter((exp) => {
      if (q && !exp.title.toLowerCase().includes(q)) return false;
      if (categoryFilter !== "all" && exp.category !== categoryFilter) {
        return false;
      }
      if (typeFilter !== "all" && exp.expenseType !== typeFilter) {
        return false;
      }
      if (payerFilter !== "all" && exp.paidByMemberId !== payerFilter) {
        return false;
      }
      const expDay = exp.expenseDate.slice(0, 10);
      if (dateFrom && expDay < dateFrom) return false;
      if (dateTo && expDay > dateTo) return false;
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "newest") {
        return (
          new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime()
        );
      }
      if (sortBy === "oldest") {
        return (
          new Date(a.expenseDate).getTime() - new Date(b.expenseDate).getTime()
        );
      }
      if (sortBy === "highest") {
        return b.amountMinor - a.amountMinor;
      }
      return a.amountMinor - b.amountMinor;
    });

    return list;
  }, [
    expenses,
    searchQuery,
    categoryFilter,
    typeFilter,
    payerFilter,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const summary = useMemo(() => {
    let totalMinor = 0;
    let highestExpense: ExpenseWithSplits | null = null;
    let latestExpense: ExpenseWithSplits | null = null;

    for (const exp of expenses) {
      totalMinor += exp.amountMinor;
      if (!highestExpense || exp.amountMinor > highestExpense.amountMinor) {
        highestExpense = exp;
      }
      if (
        !latestExpense ||
        new Date(exp.expenseDate).getTime() >
          new Date(latestExpense.expenseDate).getTime()
      ) {
        latestExpense = exp;
      }
    }

    return {
      totalMinor,
      count: expenses.length,
      highestExpense,
      latestExpense,
    };
  }, [expenses]);

  const currentUserBalance = useMemo(() => {
    if (!currentMember) return null;
    const report = calculateTripBalances({
      tripId: trip.id,
      members,
      expenses,
    });
    return (
      report.memberBalances.find((b) => b.memberId === currentMember.id) ??
      null
    );
  }, [trip.id, members, expenses, currentMember]);

  const handleDelete = async (expense: ExpenseWithSplits) => {
    if (!window.confirm(`Delete expense "${expense.title}"?`)) {
      return;
    }

    try {
      await deleteExpenseInSupabase(expense.id);
      toast.success(`Deleted "${expense.title}"`);
      await onReload();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete expense."
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <TripWorkspaceNav
        tripId={trip.id}
        tripName={trip.name}
        subtitle={`Total Recorded: ${formatCurrency(summary.totalMinor, trip.currency)}`}
        tripStatus={trip.status}
        activeTab="expenses"
        isDemoMode={isDemoMode}
        connectionStatus={connectionStatus}
        actions={
          <>
            {!isDemoMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onReload()}
                aria-label="Refresh expenses"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
            {isTripActive && !isDemoMode && (
              <Button
                size="sm"
                className="bg-teal-600 text-white hover:bg-teal-700"
                onClick={() => {
                  setEditingExpense(null);
                  setModalOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Add Expense
              </Button>
            )}
          </>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
        {currentUserBalance && (
          <div className="grid gap-3 rounded-xl border border-teal-200/80 bg-teal-50/50 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium uppercase text-teal-800">
                Your Paid ({currentUserBalance.displayName})
              </p>
              <p className="font-mono text-lg font-bold text-slate-900">
                {formatCurrency(currentUserBalance.totalPaidMinor, trip.currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase text-teal-800">
                Your Allocated Share
              </p>
              <p className="font-mono text-lg font-bold text-slate-900">
                {formatCurrency(
                  currentUserBalance.totalConsumedMinor,
                  trip.currency
                )}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase text-teal-800">
                Your Net Balance
              </p>
              <p
                className={`font-mono text-lg font-bold ${
                  currentUserBalance.netBalanceMinor > 0
                    ? "text-emerald-700"
                    : currentUserBalance.netBalanceMinor < 0
                      ? "text-rose-700"
                      : "text-slate-700"
                }`}
              >
                {formatSignedMinor(
                  currentUserBalance.netBalanceMinor,
                  trip.currency
                )}
              </p>
            </div>
          </div>
        )}
        {/* 4 Summary Cards */}
        <section
          aria-label="Expense Summary"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total Recorded
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-700">
                {formatCurrency(summary.totalMinor, trip.currency)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Expenses Count
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.count}
              </p>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Highest Expense
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {summary.highestExpense
                  ? formatCurrency(
                      summary.highestExpense.amountMinor,
                      trip.currency
                    )
                  : "—"}
              </p>
              {summary.highestExpense && (
                <p className="truncate text-xs text-slate-500">
                  {summary.highestExpense.title}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Latest Expense
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {summary.latestExpense
                  ? formatCurrency(
                      summary.latestExpense.amountMinor,
                      trip.currency
                    )
                  : "—"}
              </p>
              {summary.latestExpense && (
                <p className="truncate text-xs text-slate-500">
                  {summary.latestExpense.title}
                </p>
              )}
            </CardContent>
          </Card>
        </section>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left 8 Cols: Filters + Expense History */}
          <section className="space-y-4 lg:col-span-8">
            {/* Search, Filters & Sort */}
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
                      placeholder="Search expenses by title..."
                      aria-label="Search expenses"
                      className="h-9 w-full rounded-lg border border-slate-200 pr-3 pl-9 text-sm"
                    />
                  </div>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort expenses"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="highest">Highest Amount</option>
                    <option value="lowest">Lowest Amount</option>
                  </select>
                </div>

                {/* Category pills */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      categoryFilter === "all"
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    All
                  </button>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setCategoryFilter(c.value)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        categoryFilter === c.value
                          ? "bg-teal-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                {/* Secondary filters */}
                <div className="grid gap-2 sm:grid-cols-4">
                  <select
                    value={payerFilter}
                    onChange={(e) => setPayerFilter(e.target.value)}
                    aria-label="Filter by payer"
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    <option value="all">All Payers</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        Paid by: {m.displayName}
                      </option>
                    ))}
                  </select>

                  <select
                    value={typeFilter}
                    onChange={(e) =>
                      setTypeFilter(e.target.value as ExpenseType | "all")
                    }
                    aria-label="Filter by expense type"
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    <option value="all">All Types</option>
                    <option value="regular">Regular</option>
                    <option value="fixed">Fixed / Advance</option>
                  </select>

                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="From date"
                    className="h-8 rounded-md border border-slate-200 px-2 text-xs"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="To date"
                    className="h-8 rounded-md border border-slate-200 px-2 text-xs"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Expense List */}
            {filteredExpenses.length === 0 ? (
              <EmptyState
                icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
                title={
                  expenses.length === 0
                    ? "No expenses recorded yet"
                    : "No matching expenses"
                }
                description={
                  expenses.length === 0
                    ? "Add your first shared expense, fixed hotel booking, or meal split."
                    : "Try adjusting your search or category/date filters."
                }
                action={
                  expenses.length === 0 && isTripActive ? (
                    <Button
                      className="bg-teal-600 text-white hover:bg-teal-700"
                      onClick={() => {
                        setEditingExpense(null);
                        setModalOpen(true);
                      }}
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      Add First Expense
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredExpenses.map((exp) => {
                  const payerName =
                    memberMap.get(exp.paidByMemberId)?.displayName ?? "Unknown";
                  const canModify =
                    !isDemoMode &&
                    isTripActive &&
                    (isAdmin ||
                      (currentUserId !== null &&
                        exp.createdBy === currentUserId));

                  return (
                    <Card
                      key={exp.id}
                      className="border-slate-200 bg-white shadow-xs"
                    >
                      <CardContent className="space-y-3 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-slate-900">
                                {exp.title}
                              </h3>
                              <Badge
                                variant="secondary"
                                className="capitalize text-[11px]"
                              >
                                {exp.category}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="capitalize text-[11px]"
                              >
                                {exp.splitType}
                              </Badge>
                              {exp.expenseType === "fixed" && (
                                <Badge className="bg-indigo-50 text-indigo-700 hover:bg-indigo-50 text-[11px]">
                                  Fixed Cost
                                </Badge>
                              )}
                            </div>
                            <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {new Date(exp.expenseDate).toLocaleString()}
                              </span>
                              <span>&middot;</span>
                              <span>
                                Paid by{" "}
                                <strong className="text-slate-700">
                                  {payerName}
                                </strong>
                              </span>
                              <span>&middot;</span>
                              <span>{exp.splits.length} participants</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono text-lg font-bold text-slate-900">
                              {formatCurrency(exp.amountMinor, trip.currency)}
                            </span>
                            {canModify && (
                              <div className="flex items-center gap-1">
                                <Button
                                  size="icon-xs"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingExpense(exp);
                                    setModalOpen(true);
                                  }}
                                  aria-label={`Edit ${exp.title}`}
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  size="icon-xs"
                                  variant="ghost"
                                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                  onClick={() => void handleDelete(exp)}
                                  aria-label={`Delete ${exp.title}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>

                        {exp.description && (
                          <p className="text-xs text-slate-600">
                            {exp.description}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-xs">
                          {exp.splits.map((s) => {
                            const memberName =
                              memberMap.get(s.memberId)?.displayName ?? "Member";
                            return (
                              <span
                                key={s.id}
                                className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2 py-1 text-slate-700"
                              >
                                <span>{memberName}:</span>
                                <strong className="font-mono">
                                  {formatCurrency(s.shareMinor, trip.currency)}
                                </strong>
                                {s.isExplicitOverride && (
                                  <Badge className="bg-amber-100 px-1 py-0 text-[9px] text-amber-800 hover:bg-amber-100">
                                    Override
                                  </Badge>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right 4 Cols: Member Lifecycle Panel */}
          <aside className="space-y-4 lg:col-span-4">
            <MemberLifecyclePanel
              tripId={trip.id}
              members={members}
              isAdmin={isAdmin}
              onUpdated={onReload}
            />
          </aside>
        </div>
      </main>

      {modalOpen && (
        <ExpenseFormModal
          tripId={trip.id}
          currency={trip.currency}
          members={members}
          currentMember={currentMember}
          editingExpense={editingExpense}
          onClose={() => setModalOpen(false)}
          onSaved={onReload}
        />
      )}
    </div>
  );
}
