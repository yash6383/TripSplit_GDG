import { CURRENCY_DECIMALS } from "@/lib/constants/trip";
import type { SupportedCurrency } from "@/types";

export function getCurrencyDecimals(currency: SupportedCurrency = "INR"): number {
  return CURRENCY_DECIMALS[currency] ?? 2;
}

/**
 * Converts a decimal currency string (e.g. "1250.50") to integer minor units (e.g. 125050)
 * using pure string parsing so floating-point precision errors never occur.
 */
export function parseMinorUnits(
  rawValue: string,
  currency: SupportedCurrency = "INR"
): number {
  const cleaned = rawValue.trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error("Enter a valid non-negative monetary amount.");
  }

  const decimals = getCurrencyDecimals(currency);
  const [wholePart, fracPart = ""] = cleaned.split(".");

  if (fracPart.length > decimals) {
    throw new Error(
      decimals === 0
        ? `${currency} does not support decimal subunits.`
        : `Enter at most ${decimals} decimal places for ${currency}.`
    );
  }

  const paddedFrac = fracPart.padEnd(decimals, "0");
  const multiplier = Math.pow(10, decimals);
  const wholeMinor = Number.parseInt(wholePart, 10) * multiplier;
  const fracMinor = decimals === 0 ? 0 : Number.parseInt(paddedFrac, 10);
  const total = wholeMinor + fracMinor;

  if (!Number.isSafeInteger(total)) {
    throw new Error("Amount is too large.");
  }

  return total;
}

export function formatMinorInput(
  amountMinor: number,
  currency: SupportedCurrency = "INR"
): string {
  const decimals = getCurrencyDecimals(currency);
  if (decimals === 0) return String(amountMinor);
  const divisor = Math.pow(10, decimals);
  const whole = Math.floor(amountMinor / divisor);
  const frac = Math.abs(amountMinor % divisor)
    .toString()
    .padStart(decimals, "0");
  return `${whole}.${frac}`;
}
