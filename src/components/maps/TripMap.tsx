"use client";

import dynamic from "next/dynamic";
import type { RouteLeg, TripStop } from "@/types";
import { Skeleton } from "@/components/ui/skeleton";

const TripMapClient = dynamic(() => import("./TripMapClient"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100/80 p-6 text-center">
      <Skeleton className="mb-3 h-8 w-8 rounded-full" />
      <p className="text-sm font-medium text-slate-700">
        Loading interactive map...
      </p>
      <p className="mt-1 text-xs text-slate-500">
        OpenStreetMap tiles &amp; route geometry
      </p>
    </div>
  ),
});

interface TripMapProps {
  stops: TripStop[];
  legs: RouteLeg[];
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
}

export function TripMap(props: TripMapProps) {
  return <TripMapClient {...props} />;
}
