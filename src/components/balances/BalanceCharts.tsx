"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SupportedCurrency } from "@/types";
import type { MemberFinancialPosition } from "@/lib/balances/balance-types";
import { getCurrencyDecimals } from "@/lib/expenses/money";
import { formatCurrency } from "@/lib/constants/trip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BalanceChartsProps {
  memberBalances: MemberFinancialPosition[];
  currency: SupportedCurrency;
}

export function BalanceCharts({
  memberBalances,
  currency,
}: BalanceChartsProps) {
  if (memberBalances.length === 0) return null;

  const divisor = Math.pow(10, getCurrencyDecimals(currency));
  const chartData = memberBalances.map((m) => ({
    name: m.displayName,
    paid: m.totalPaidMinor / divisor,
    consumed: m.totalConsumedMinor / divisor,
    net: m.netBalanceMinor / divisor,
    paidMinor: m.totalPaidMinor,
    consumedMinor: m.totalConsumedMinor,
    netMinor: m.netBalanceMinor,
  }));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Chart 1: Paid vs Consumed per Member */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Paid vs. Consumed by Member
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) =>
                    formatCurrency(
                      Math.round(Number(value ?? 0) * divisor),
                      currency
                    )
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="paid"
                  name="Total Paid"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="consumed"
                  name="Total Consumed"
                  fill="#64748b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Net Balance Overview */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold text-slate-800">
            Net Financial Position
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <ReferenceLine y={0} stroke="#0f172a" strokeWidth={1} />
                <Tooltip
                  formatter={(value) =>
                    formatCurrency(
                      Math.round(Number(value ?? 0) * divisor),
                      currency
                    )
                  }
                />
                <Bar dataKey="net" name="Net Balance" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.netMinor >= 0 ? "#059669" : "#e11d48"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
