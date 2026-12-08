"use client";

import { Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Users } from "lucide-react";
import { toast } from "sonner";
import { joinTripByCode } from "@/lib/itinerary/trip-service";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function JoinTripContent() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params?.code ?? "";
  const [joining, setJoining] = useState(false);

  const handleJoin = async () => {
    setJoining(true);
    try {
      const trip = await joinTripByCode(code);
      toast.success(`Joined "${trip.name}"!`);
      router.push(`/trips/${trip.id}/itinerary`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not join trip.");
    } finally {
      setJoining(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="mb-6">
        <BrandLogo />
      </div>
      <Card className="w-full max-w-md border-slate-200 bg-white shadow-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-600">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle>
            <h1 className="text-xl font-semibold text-slate-900">
              Join Group Trip
            </h1>
          </CardTitle>
          <CardDescription>
            Invite Code:{" "}
            <span className="font-mono font-semibold text-slate-900">
              {code}
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-center">
          <p className="text-sm text-slate-600">
            Joining records your join timestamp so future itinerary and expense
            rules apply accurately.
          </p>
          <Button
            onClick={() => void handleJoin()}
            disabled={joining}
            className="w-full bg-teal-600 text-white hover:bg-teal-700"
          >
            {joining ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Join Trip Now
          </Button>
          <div className="flex justify-center gap-2 pt-1">
            <Link
              href={`/login?next=${encodeURIComponent(`/join/${code}`)}`}
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign in first
            </Link>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Back to Dashboard
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}

export default function JoinTripPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading invite...</div>}>
      <JoinTripContent />
    </Suspense>
  );
}
