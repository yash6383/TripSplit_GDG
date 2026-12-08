"use client";

import { useState } from "react";
import { Shield, UserCheck, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import type { TripMember } from "@/types";
import { updateTripMemberLifecycle } from "@/lib/expenses/expense-service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isSoleActiveAdmin } from "@/lib/security/redirect";

interface MemberLifecyclePanelProps {
  tripId: string;
  members: TripMember[];
  isAdmin: boolean;
  onUpdated: () => Promise<void>;
}

export function MemberLifecyclePanel({
  tripId,
  members,
  isAdmin,
  onUpdated,
}: MemberLifecyclePanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleMarkLeft = async (member: TripMember) => {
    setBusyId(member.id);
    try {
      await updateTripMemberLifecycle({
        tripId,
        memberId: member.id,
        status: "left",
        leftAt: new Date().toISOString(),
      });
      toast.success(`${member.displayName} marked as left`, {
        description: "They will not be auto-charged for later expenses.",
      });
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update member."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleReactivate = async (member: TripMember) => {
    setBusyId(member.id);
    try {
      await updateTripMemberLifecycle({
        tripId,
        memberId: member.id,
        status: "active",
        leftAt: null,
      });
      toast.success(`${member.displayName} reactivated`);
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to reactivate member."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRole = async (member: TripMember) => {
    const nextRole = member.role === "admin" ? "member" : "admin";
    setBusyId(member.id);
    try {
      await updateTripMemberLifecycle({
        tripId,
        memberId: member.id,
        role: nextRole,
      });
      toast.success(`${member.displayName} is now ${nextRole}`);
      await onUpdated();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change role."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="h-4 w-4 text-teal-600" aria-hidden="true" />
          Trip Members ({members.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="divide-y divide-slate-100 p-0">
        {members.map((member) => {
          const soleAdmin = isSoleActiveAdmin(member, members);
          return (
          <div
            key={member.id}
            className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">
                  {member.displayName}
                </span>
                <Badge
                  variant="secondary"
                  className={
                    member.role === "admin"
                      ? "bg-teal-50 text-teal-700"
                      : "bg-slate-100 text-slate-600"
                  }
                >
                  {member.role}
                </Badge>
                {member.status === "left" && (
                  <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                    Left
                  </Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Joined: {new Date(member.joinedAt).toLocaleDateString()}
                {member.leftAt &&
                  ` · Left: ${new Date(member.leftAt).toLocaleDateString()}`}
              </p>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-1.5">
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busyId === member.id || soleAdmin}
                  onClick={() => void handleToggleRole(member)}
                  title={
                    soleAdmin
                      ? "Promote another active admin before demoting"
                      : "Toggle Admin/Member role"
                  }
                >
                  <Shield className="mr-1 h-3 w-3" />
                  {member.role === "admin" ? "Demote" : "Make Admin"}
                </Button>
                {member.status === "active" ? (
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busyId === member.id || soleAdmin}
                    onClick={() => void handleMarkLeft(member)}
                    title={
                      soleAdmin
                        ? "Promote another active admin before leaving"
                        : "Mark member as left from now"
                    }
                    className="text-amber-700 hover:bg-amber-50"
                  >
                    <UserMinus className="mr-1 h-3 w-3" />
                    Mark Left
                  </Button>
                ) : (
                  <Button
                    size="xs"
                    variant="outline"
                    disabled={busyId === member.id}
                    onClick={() => void handleReactivate(member)}
                    className="text-teal-700 hover:bg-teal-50"
                  >
                    <UserCheck className="mr-1 h-3 w-3" />
                    Reactivate
                  </Button>
                )}
              </div>
            )}
          </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
