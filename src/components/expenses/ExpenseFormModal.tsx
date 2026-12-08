"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Lock, X } from "lucide-react";
import { toast } from "sonner";
import type {
  ExpenseCategory,
  ExpenseType,
  ExpenseWithSplits,
  SplitType,
  SupportedCurrency,
  TripMember,
} from "@/types";
import {
  EXPENSE_CATEGORIES,
  formatCurrency,
} from "@/lib/constants/trip";
import {
  formatMinorInput,
  parseMinorUnits,
} from "@/lib/expenses/money";
import {
  calculateEqualSplits,
  validateExactSplits,
} from "@/lib/expenses/split-calculator";
import {
  checkOverrideAuthorization,
  getDefaultEligibleMemberIds,
  isMemberEligibleAt,
} from "@/lib/expenses/participant-eligibility";
import {
  createExpenseWithSplits,
  updateExpenseWithSplits,
} from "@/lib/expenses/expense-service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ExpenseFormModalProps {
  tripId: string;
  currency: SupportedCurrency;
  members: TripMember[];
  currentMember: TripMember | null;
  editingExpense: ExpenseWithSplits | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

function toLocalDateTimeInput(isoString?: string): string {
  const date = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ExpenseFormModal({
  tripId,
  currency,
  members,
  currentMember,
  editingExpense,
  onClose,
  onSaved,
}: ExpenseFormModalProps) {
  const isAdmin = currentMember?.role === "admin";
  const initialDateLocal = toLocalDateTimeInput(editingExpense?.expenseDate);
  const initialDateIso = editingExpense?.expenseDate ?? new Date().toISOString();

  const [title, setTitle] = useState(editingExpense?.title ?? "");
  const [description, setDescription] = useState(
    editingExpense?.description ?? ""
  );
  const [amountInput, setAmountInput] = useState(
    editingExpense
      ? formatMinorInput(editingExpense.amountMinor, currency)
      : ""
  );
  const [category, setCategory] = useState<ExpenseCategory>(
    editingExpense?.category ?? "food"
  );
  const [expenseDateLocal, setExpenseDateLocal] = useState(initialDateLocal);
  const [paidByMemberId, setPaidByMemberId] = useState(
    editingExpense?.paidByMemberId ??
      currentMember?.id ??
      members[0]?.id ??
      ""
  );
  const [splitType, setSplitType] = useState<SplitType>(
    editingExpense?.splitType ?? "equal"
  );
  const [expenseType, setExpenseType] = useState<ExpenseType>(
    editingExpense?.expenseType ?? "regular"
  );

  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(() => {
    if (editingExpense) {
      return editingExpense.splits.map((s) => s.memberId);
    }
    return getDefaultEligibleMemberIds(members, initialDateIso);
  });

  const [exactInputs, setExactInputs] = useState<Record<string, string>>(() => {
    if (!editingExpense) return {};
    const map: Record<string, string> = {};
    for (const s of editingExpense.splits) {
      map[s.memberId] = formatMinorInput(s.shareMinor, currency);
    }
    return map;
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [submitting, onClose]);

  const expenseDateIso = useMemo(() => {
    const parsed = new Date(expenseDateLocal);
    return Number.isNaN(parsed.getTime())
      ? new Date().toISOString()
      : parsed.toISOString();
  }, [expenseDateLocal]);

  const parsedAmount = useMemo(() => {
    if (!amountInput.trim()) return { minor: 0, error: null as string | null };
    try {
      const minor = parseMinorUnits(amountInput, currency);
      if (minor <= 0) {
        return { minor: 0, error: "Amount must be greater than zero." };
      }
      return { minor, error: null };
    } catch (err) {
      return {
        minor: 0,
        error: err instanceof Error ? err.message : "Invalid amount",
      };
    }
  }, [amountInput, currency]);

  const handleDateChange = (newLocal: string) => {
    setExpenseDateLocal(newLocal);
    if (!editingExpense && expenseType === "regular") {
      const parsed = new Date(newLocal);
      if (!Number.isNaN(parsed.getTime())) {
        setSelectedMemberIds(
          getDefaultEligibleMemberIds(members, parsed.toISOString())
        );
      }
    }
  };

  const toggleParticipant = (memberId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const equalPreview = useMemo(() => {
    if (
      splitType !== "equal" ||
      parsedAmount.minor <= 0 ||
      selectedMemberIds.length === 0
    ) {
      return null;
    }
    try {
      return calculateEqualSplits(parsedAmount.minor, selectedMemberIds);
    } catch {
      return null;
    }
  }, [splitType, parsedAmount.minor, selectedMemberIds]);

  const exactValidation = (() => {
    if (splitType !== "exact" || parsedAmount.minor <= 0) return null;
    const entries: { memberId: string; shareMinor: number }[] = [];
    for (const memberId of selectedMemberIds) {
      const raw = exactInputs[memberId]?.trim() || "0";
      try {
        const shareMinor = parseMinorUnits(raw, currency);
        entries.push({ memberId, shareMinor });
      } catch {
        return {
          valid: false,
          totalAllocatedMinor: 0,
          remainingMinor: parsedAmount.minor,
          error: "Enter valid non-negative amounts for all selected members.",
          entries: [],
        };
      }
    }
    return {
      ...validateExactSplits(parsedAmount.minor, entries),
      entries,
    };
  })();

  const overrideCheck = useMemo(
    () =>
      checkOverrideAuthorization({
        members,
        participantIds: selectedMemberIds,
        expenseDateIso,
        expenseType,
        isAdmin,
      }),
    [members, selectedMemberIds, expenseDateIso, expenseType, isAdmin]
  );

  const canSubmit =
    !submitting &&
    title.trim().length > 0 &&
    parsedAmount.minor > 0 &&
    !parsedAmount.error &&
    Boolean(paidByMemberId) &&
    selectedMemberIds.length > 0 &&
    overrideCheck.allowed &&
    (splitType === "equal"
      ? Boolean(equalPreview)
      : Boolean(exactValidation?.valid));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const overriddenSet = new Set(overrideCheck.overriddenMemberIds);
    const computedSplits =
      splitType === "equal" && equalPreview
        ? equalPreview.allocations.map((a) => ({
            memberId: a.memberId,
            shareMinor: a.shareMinor,
            isExplicitOverride: overriddenSet.has(a.memberId),
          }))
        : (exactValidation?.entries ?? []).map((a) => ({
            memberId: a.memberId,
            shareMinor: a.shareMinor,
            isExplicitOverride: overriddenSet.has(a.memberId),
          }));

    setSubmitting(true);
    try {
      if (editingExpense) {
        await updateExpenseWithSplits(editingExpense.id, editingExpense.version, {
          title: title.trim(),
          description: description.trim() || null,
          amountMinor: parsedAmount.minor,
          category,
          expenseDate: expenseDateIso,
          paidByMemberId,
          splitType,
          expenseType,
          splits: computedSplits,
        });
        toast.success("Expense updated!");
      } else {
        await createExpenseWithSplits({
          tripId,
          title: title.trim(),
          description: description.trim() || null,
          amountMinor: parsedAmount.minor,
          category,
          expenseDate: expenseDateIso,
          paidByMemberId,
          splitType,
          expenseType,
          splits: computedSplits,
        });
        toast.success("Expense added!");
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save expense."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingExpense ? "Edit Expense" : "Add Expense"}
    >
      <Card className="max-h-[90vh] w-full max-w-xl overflow-y-auto border-slate-200 bg-white shadow-xl">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <CardTitle className="text-lg text-slate-900">
            {editingExpense ? "Edit Expense" : "Add Trip Expense"}
          </CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="pt-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="exp-title"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Title
                </label>
                <input
                  id="exp-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Jaipur Hotel Booking"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="exp-amount"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Amount ({currency})
                </label>
                <input
                  id="exp-amount"
                  required
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm font-mono"
                />
                {parsedAmount.error && (
                  <p className="mt-1 text-xs text-rose-600">
                    {parsedAmount.error}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="exp-category"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Category
                </label>
                <select
                  id="exp-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ExpenseCategory)
                  }
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="exp-date"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Date &amp; Time
                </label>
                <input
                  id="exp-date"
                  type="datetime-local"
                  required
                  value={expenseDateLocal}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="exp-payer"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Paid By
                </label>
                <select
                  id="exp-payer"
                  value={paidByMemberId}
                  onChange={(e) => setPaidByMemberId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.displayName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Expense Type & Split Type */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Expense Type
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(["regular", "fixed"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setExpenseType(type)}
                      className={`h-9 rounded-lg border text-xs font-medium transition ${
                        expenseType === type
                          ? "border-teal-600 bg-teal-50 text-teal-700"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {type === "regular" ? "Regular" : "Fixed / Advance"}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-slate-700">
                  Split Type
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(["equal", "exact"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSplitType(type)}
                      className={`h-9 rounded-lg border text-xs font-medium transition ${
                        splitType === type
                          ? "border-teal-600 bg-teal-50 text-teal-700"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      {type === "equal" ? "Equal Split" : "Exact Amounts"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Participants */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  Split Among ({selectedMemberIds.length} selected)
                </span>
                {expenseType === "fixed" && (
                  <span className="text-[11px] text-teal-700">
                    Fixed cost: choose upfront participants freely
                  </span>
                )}
              </div>

              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {members.map((member) => {
                  const checked = selectedMemberIds.includes(member.id);
                  const eligibility = isMemberEligibleAt(member, expenseDateIso);
                  const outOfWindow =
                    expenseType === "regular" && !eligibility.eligible;
                  const disabled = outOfWindow && !isAdmin;

                  const equalShare = equalPreview?.allocations.find(
                    (a) => a.memberId === member.id
                  )?.shareMinor;

                  return (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => toggleParticipant(member.id)}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600"
                        />
                        <span className="font-medium text-slate-900">
                          {member.displayName}
                        </span>
                        {outOfWindow && (
                          <Badge
                            variant="secondary"
                            className="bg-amber-100 text-[10px] text-amber-800"
                          >
                            {eligibility.reason === "joined_later"
                              ? "Joined later"
                              : "Left earlier"}
                            {!isAdmin && (
                              <Lock className="ml-1 inline h-2.5 w-2.5" />
                            )}
                          </Badge>
                        )}
                      </label>

                      {checked && splitType === "equal" && equalShare != null && (
                        <span className="font-mono text-xs font-semibold text-teal-700">
                          {formatCurrency(equalShare, currency)}
                        </span>
                      )}

                      {checked && splitType === "exact" && (
                        <input
                          type="text"
                          inputMode="decimal"
                          value={exactInputs[member.id] ?? ""}
                          onChange={(e) =>
                            setExactInputs((prev) => ({
                              ...prev,
                              [member.id]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          aria-label={`Exact share for ${member.displayName}`}
                          className="h-8 w-28 rounded-md border border-slate-200 px-2 text-right font-mono text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {!overrideCheck.allowed && overrideCheck.error && (
                <p role="alert" className="text-xs text-rose-600">
                  {overrideCheck.error}
                </p>
              )}

              {splitType === "exact" && exactValidation && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs ${
                    exactValidation.valid
                      ? "bg-teal-50 text-teal-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  Allocated:{" "}
                  <strong>
                    {formatCurrency(
                      exactValidation.totalAllocatedMinor,
                      currency
                    )}
                  </strong>{" "}
                  of{" "}
                  <strong>
                    {formatCurrency(parsedAmount.minor, currency)}
                  </strong>{" "}
                  {exactValidation.remainingMinor !== 0 && (
                    <span>
                      ({exactValidation.remainingMinor > 0 ? "Remaining: " : "Excess: "}
                      {formatCurrency(
                        Math.abs(exactValidation.remainingMinor),
                        currency
                      )}
                      )
                    </span>
                  )}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="exp-desc"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Notes / Description (optional)
              </label>
              <input
                id="exp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Receipt details or split note"
                className="h-9 w-full rounded-lg border border-slate-200 px-3 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!canSubmit}
                className="bg-teal-600 text-white hover:bg-teal-700"
              >
                {submitting && (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                )}
                {editingExpense ? "Update Expense" : "Save Expense"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
