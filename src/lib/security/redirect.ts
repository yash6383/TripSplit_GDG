import type { TripMember } from "@/types";

/**
 * Sanitizes a post-authentication redirect path so only relative in-app paths
 * are allowed (blocks protocol-relative `//evil.com`, backslashes, and full URLs).
 */
export function getSafeRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!rawNext) return fallback;
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return fallback;
  if (/^\/[^/]*:/.test(trimmed)) return fallback;
  return trimmed;
}

/**
 * Counts active trip administrators to ensure a trip cannot be left without any admin.
 */
export function countActiveAdmins(members: TripMember[]): number {
  return members.filter((m) => m.role === "admin" && m.status === "active").length;
}

export function isSoleActiveAdmin(
  member: Pick<TripMember, "role" | "status">,
  members: TripMember[]
): boolean {
  return (
    member.role === "admin" &&
    member.status === "active" &&
    countActiveAdmins(members) <= 1
  );
}
