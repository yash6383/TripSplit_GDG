export type MemberRole = "admin" | "member";

export type MemberStatus = "active" | "left";

export interface TripMember {
  id: string;
  tripId: string;
  userId?: string | null;
  displayName: string;
  email?: string | null;
  role: MemberRole;
  joinedAt: string; // ISO timestamp
  leftAt?: string | null; // ISO timestamp
  status: MemberStatus;
}
