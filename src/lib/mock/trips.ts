import type { Trip } from "@/types";

/**
 * Presentation-only sample data for Phase 1 UI preview.
 * Not persisted in a database yet (Supabase persistence is implemented in Phase 2+).
 */
export interface PreviewTrip extends Trip {
  memberCount: number;
  stopCount: number;
  totalSpentMinor: number;
}

export const PREVIEW_TRIPS: PreviewTrip[] = [
  {
    id: "preview-rajasthan-1",
    name: "Rajasthan Heritage Loop",
    origin: "Delhi",
    destination: "Udaipur",
    startDate: "2026-12-10",
    endDate: "2026-12-15",
    currency: "INR",
    joinCode: "RAJ-2026",
    createdBy: "preview-aman",
    status: "active",
    memberCount: 4,
    stopCount: 5,
    totalSpentMinor: 1260000, // ₹12,600.00
  },
  {
    id: "preview-spiti-2",
    name: "Spiti Valley Roadtrip",
    origin: "Chandigarh",
    destination: "Manali",
    startDate: "2026-11-02",
    endDate: "2026-11-08",
    currency: "INR",
    joinCode: "SPITI-08",
    createdBy: "preview-aman",
    status: "closed",
    memberCount: 5,
    stopCount: 6,
    totalSpentMinor: 3420000, // ₹34,200.00
  },
];
