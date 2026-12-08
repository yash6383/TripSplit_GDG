import type { ExpenseType, TripMember } from "@/types";

export type EligibilityReason = "active" | "joined_later" | "left_earlier";

export interface MemberEligibility {
  eligible: boolean;
  reason: EligibilityReason;
}

/**
 * Evaluates half-open membership interval [joinedAt, leftAt):
 * - A member is eligible if joinedAt <= expenseDate AND (leftAt == null || expenseDate < leftAt).
 * - Expenses at or after leftAt do not automatically include the early leaver.
 */
export function isMemberEligibleAt(
  member: Pick<TripMember, "joinedAt" | "leftAt">,
  expenseDateIso: string
): MemberEligibility {
  const expenseMs = new Date(expenseDateIso).getTime();
  const joinedMs = new Date(member.joinedAt).getTime();

  if (Number.isNaN(expenseMs) || Number.isNaN(joinedMs)) {
    return { eligible: false, reason: "joined_later" };
  }

  if (expenseMs < joinedMs) {
    return { eligible: false, reason: "joined_later" };
  }

  if (member.leftAt) {
    const leftMs = new Date(member.leftAt).getTime();
    if (!Number.isNaN(leftMs) && expenseMs >= leftMs) {
      return { eligible: false, reason: "left_earlier" };
    }
  }

  return { eligible: true, reason: "active" };
}

export function getDefaultEligibleMemberIds(
  members: TripMember[],
  expenseDateIso: string
): string[] {
  return members
    .filter((m) => isMemberEligibleAt(m, expenseDateIso).eligible)
    .map((m) => m.id);
}

export function checkOverrideAuthorization(params: {
  members: TripMember[];
  participantIds: string[];
  expenseDateIso: string;
  expenseType: ExpenseType;
  isAdmin: boolean;
}): {
  allowed: boolean;
  overriddenMemberIds: string[];
  error?: string;
} {
  if (params.expenseType === "fixed") {
    return {
      allowed: true,
      overriddenMemberIds: [],
    };
  }

  const memberMap = new Map(params.members.map((m) => [m.id, m]));
  const overriddenMemberIds: string[] = [];

  for (const id of params.participantIds) {
    const member = memberMap.get(id);
    if (!member) {
      return {
        allowed: false,
        overriddenMemberIds: [],
        error: "Invalid participant selected.",
      };
    }

    const { eligible } = isMemberEligibleAt(member, params.expenseDateIso);
    if (!eligible) {
      overriddenMemberIds.push(id);
    }
  }

  if (overriddenMemberIds.length > 0 && !params.isAdmin) {
    return {
      allowed: false,
      overriddenMemberIds,
      error:
        "Only Trip Admins can explicitly include late joiners or early leavers outside their membership window.",
    };
  }

  return {
    allowed: true,
    overriddenMemberIds,
  };
}
