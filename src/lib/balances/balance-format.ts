import { formatCurrency } from "@/lib/constants/trip";
import type { SupportedCurrency } from "@/types";
import type { BalanceStatus } from "@/lib/balances/balance-types";

export function formatSignedMinor(
  netMinor: number,
  currency: SupportedCurrency = "INR"
): string {
  if (netMinor > 0) return `+${formatCurrency(netMinor, currency)}`;
  if (netMinor < 0) return `-${formatCurrency(Math.abs(netMinor), currency)}`;
  return formatCurrency(0, currency);
}

export function formatBalanceStatusLabel(
  status: BalanceStatus,
  netMinor: number,
  currency: SupportedCurrency = "INR"
): string {
  if (status === "OWED") {
    return `Gets back ${formatCurrency(netMinor, currency)}`;
  }
  if (status === "OWES") {
    return `Owes ${formatCurrency(Math.abs(netMinor), currency)}`;
  }
  return "Settled";
}
