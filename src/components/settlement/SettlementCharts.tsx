"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SupportedCurrency } from "@/types";
import type { TripFinalAnalytics } from "@/lib/settlement/analytics-engine";
import { getCurrencyDecimals } from "@/lib/expenses/money";
import { formatCurrency } from "@/lib/constants/trip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CATEGORY_COLORS = [
  "#0d9488",
  "#0284c7",
  "#6366f1",
  "#f59e0b",
  "#ec4899",
  "#64748b",
];

interface SettlementChartsProps {
  analytics: TripFinalAnalytics;
  currency: SupportedCurrency;
}

export function SettlementCharts({
  analytics,
  currency,
}: SettlementChartsProps) {
  const divisor = Math.pow(10, getCurrencyDecimals(currency));

  const nonZeroCategories = analytics.categoryBreakdown
    .filter((c) => c.totalMinor > 0)
    .map((c) => ({
      name: c.label,
      value: c.totalMinor / divisor,
      percentage: c.percentage,
    }));

  const categoryBarData = analytics.categoryBreakdown.map((c) => ({
    name: c.label,
    total: c.totalMinor / divisor,
  }));

  const dailyData = analytics.dailyTrend.map((d) => ({
    label: `Day ${d.dayNumber}`,
    date: d.date,
    total: d.totalMinor / divisor,
  }));

  const memberData = analytics.perPersonAnalysis.map((p) => ({
    name: p.displayName,
    paid: p.totalPaidMinor / divisor,
    consumed: p.totalConsumedMinor / divisor,
  }));

  const fmtTooltip = (val: unknown) =>
    formatCurrency(Math.round(Number(val ?? 0) * divisor), currency);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* A. Category Pie / Donut Chart */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Category Share
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          {nonZeroCategories.length === 0 ? (
            <p className="py-16 text-center text-xs text-slate-500">
              No expenses recorded yet.
            </p>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={nonZeroCategories}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={2}
                  >
                    {nonZeroCategories.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={fmtTooltip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* B. Category Bar Chart */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Spending by Category
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={categoryBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={fmtTooltip} />
                <Bar
                  dataKey="total"
                  name="Spend"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* C. Day-Wise Spending Trend */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Day-Wise Spending Trend
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={fmtTooltip}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as
                      | { date?: string }
                      | undefined;
                    return row?.date ? `${label} (${row.date})` : String(label);
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="Daily Spend"
                  stroke="#0284c7"
                  fill="#bae6fd"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* D. Paid vs Consumed Comparison */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Paid vs. Consumed Comparison
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={memberData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={fmtTooltip} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="paid"
                  name="Paid"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="consumed"
                  name="Consumed"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
