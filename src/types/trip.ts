export type TripStatus = "active" | "closed";

export type SupportedCurrency = "INR" | "USD" | "EUR" | "GBP" | "JPY" | string;

export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  currency: SupportedCurrency;
  joinCode: string;
  createdBy: string;
  status: TripStatus;
  version?: number;
  closedAt?: string | null;
  closedBy?: string | null;
  createdAt?: string;
}
