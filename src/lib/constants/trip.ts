import type { ExpenseCategory, SupportedCurrency, TransportMode } from "@/types";

export const TRANSPORT_MODES: { value: TransportMode; label: string }[] = [
  { value: "car", label: "Car / Cab" },
  { value: "bus", label: "Bus" },
  { value: "train", label: "Train" },
  { value: "flight", label: "Flight" },
  { value: "bike", label: "Bike / Two-Wheeler" },
  { value: "walking", label: "Walking" },
];

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: "stay", label: "Stay" },
  { value: "food", label: "Food" },
  { value: "transport", label: "Transport" },
  { value: "activities", label: "Activities" },
  { value: "shopping", label: "Shopping" },
  { value: "other", label: "Other" },
];

export const CURRENCY_DECIMALS: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  JPY: 0,
};

export function formatCurrency(
  amountMinor: number,
  currency: SupportedCurrency = "INR"
): string {
  const decimals = CURRENCY_DECIMALS[currency] ?? 2;
  const divisor = Math.pow(10, decimals);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amountMinor / divisor);
}
