import { formatCurrency } from "@/lib/constants/trip";
import type { TripFinalAnalytics } from "@/lib/settlement/analytics-engine";
import type {
  ExpenseWithSplits,
  SettlementTransfer,
  Trip,
  TripMember,
} from "@/types";

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildTripReportCsv(params: {
  trip: Trip;
  members: TripMember[];
  expenses: ExpenseWithSplits[];
  analytics: TripFinalAnalytics;
  transfers: SettlementTransfer[];
}): string {
  const { trip, members, expenses, analytics, transfers } = params;
  const memberNameMap = new Map(members.map((m) => [m.id, m.displayName]));
  const lines: string[] = [];

  lines.push("SECTION,KEY/TITLE,VALUE_1,VALUE_2,VALUE_3");
  lines.push(
    [
      "SUMMARY",
      trip.name,
      `${trip.origin} -> ${trip.destination}`,
      formatCurrency(analytics.totalTripCostMinor, trip.currency),
      `${analytics.totalExpenseCount} expenses`,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  lines.push("");
  lines.push("MEMBER_SPENDING,MEMBER,PAID,CONSUMED,NET_BALANCE,CONSUMPTION_%");
  for (const p of analytics.perPersonAnalysis) {
    lines.push(
      [
        "MEMBER",
        p.displayName,
        formatCurrency(p.totalPaidMinor, trip.currency),
        formatCurrency(p.totalConsumedMinor, trip.currency),
        formatCurrency(p.netBalanceMinor, trip.currency),
        `${p.consumptionPercentage}%`,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push("");
  lines.push("CATEGORY_BREAKDOWN,CATEGORY,TOTAL,COUNT,PERCENTAGE");
  for (const c of analytics.categoryBreakdown) {
    lines.push(
      [
        "CATEGORY",
        c.label,
        formatCurrency(c.totalMinor, trip.currency),
        c.count,
        `${c.percentage}%`,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push("");
  lines.push("DAILY_TREND,DATE,DAY,TOTAL,COUNT");
  for (const d of analytics.dailyTrend) {
    lines.push(
      [
        "DAY",
        d.date,
        `Day ${d.dayNumber}`,
        formatCurrency(d.totalMinor, trip.currency),
        d.count,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push("");
  lines.push("EXPENSE_RECORDS,DATE,TITLE,CATEGORY,PAID_BY,AMOUNT");
  for (const e of expenses) {
    lines.push(
      [
        "EXPENSE",
        e.expenseDate.slice(0, 10),
        e.title,
        e.category,
        memberNameMap.get(e.paidByMemberId) ?? "Member",
        formatCurrency(e.amountMinor, trip.currency),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push("");
  lines.push("SETTLEMENT_PLAN,FROM,TO,AMOUNT");
  for (const t of transfers) {
    lines.push(
      [
        "TRANSFER",
        t.fromName,
        t.toName,
        formatCurrency(t.amountMinor, trip.currency),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return lines.join("\n");
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
