"use client";

import { useEffect } from "react";
import { Calendar, X } from "lucide-react";
import type { ExpenseWithSplits, SupportedCurrency, TripMember } from "@/types";
import { formatCurrency } from "@/lib/constants/trip";
import { getMemberExpenseBreakdown } from "@/lib/balances/balance-calculator";
import { formatSignedMinor } from "@/lib/balances/balance-format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MemberBreakdownModalProps {
  tripId: string;
  currency: SupportedCurrency;
  member: TripMember;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  asOfDate: string | null;
  onClose: () => void;
}

export function MemberBreakdownModal({
  tripId,
  currency,
  member,
  members,
  expenses,
  asOfDate,
  onClose,
}: MemberBreakdownModalProps) {
  const breakdown = getMemberExpenseBreakdown(
    member.id,
    tripId,
    members,
    expenses,
    asOfDate
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${member.displayName} Financial Breakdown`}
    >
      <Card className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border-slate-200 bg-white shadow-xl">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <CardTitle className="text-lg text-slate-900">
              {member.displayName} &mdash; Financial Breakdown
            </CardTitle>
            <p className="mt-0.5 text-xs text-slate-500">
              {asOfDate
                ? `As of ${new Date(asOfDate).toLocaleString()}`
                : "All recorded trip expenses"}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close breakdown modal"
          >
            <X className="h-4 w-4" />
          </Button>
        </CardHeader>

        <CardContent className="space-y-4 pt-4">
          {/* Summary Row */}
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-center">
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Paid
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
                {formatCurrency(breakdown.totalPaidMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Total Consumed
              </p>
              <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
                {formatCurrency(breakdown.totalConsumedMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase text-slate-500">
                Net Balance
              </p>
              <p
                className={`mt-0.5 font-mono text-base font-bold ${
                  breakdown.netBalanceMinor > 0
                    ? "text-emerald-700"
                    : breakdown.netBalanceMinor < 0
                      ? "text-rose-700"
                      : "text-slate-700"
                }`}
              >
                {formatSignedMinor(breakdown.netBalanceMinor, currency)}
              </p>
            </div>
          </div>

          {/* Itemized Expense List */}
          {breakdown.items.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No expense participation recorded for {member.displayName} in this
              period.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {breakdown.items.map((item) => (
                <div
                  key={item.expenseId}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">
                        {item.title}
                      </span>
                      <Badge
                        variant="secondary"
                        className="capitalize text-[10px]"
                      >
                        {item.category}
                      </Badge>
                    </div>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(item.expenseDate).toLocaleDateString()}
                      </span>
                      <span>&middot;</span>
                      <span>
                        Total:{" "}
                        {formatCurrency(item.expenseTotalMinor, currency)}
                      </span>
                      <span>&middot;</span>
                      <span>Paid by {item.paidByName}</span>
                    </p>
                  </div>

                  <div className="text-right font-mono text-xs">
                    {item.memberPaidMinor > 0 && (
                      <p className="text-emerald-700">
                        Paid: +{formatCurrency(item.memberPaidMinor, currency)}
                      </p>
                    )}
                    {item.memberConsumedMinor > 0 && (
                      <p className="text-slate-600">
                        Share: -
                        {formatCurrency(item.memberConsumedMinor, currency)}
                      </p>
                    )}
                    <p
                      className={`font-bold ${
                        item.netImpactMinor > 0
                          ? "text-emerald-700"
                          : item.netImpactMinor < 0
                            ? "text-rose-700"
                            : "text-slate-600"
                      }`}
                    >
                      Net: {formatSignedMinor(item.netImpactMinor, currency)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
