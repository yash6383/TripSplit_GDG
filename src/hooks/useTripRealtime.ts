"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function useTripRealtime(
  tripId: string,
  enabled: boolean,
  onRemoteChange: () => void
) {
  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "connecting" | "offline"
  >(enabled ? "connecting" : "offline");
  const callbackRef = useRef(onRemoteChange);

  useEffect(() => {
    callbackRef.current = onRemoteChange;
  }, [onRemoteChange]);

  useEffect(() => {
    if (!enabled || !tripId) {
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      return;
    }

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        callbackRef.current();
      }, 250);
    };

    const channel = supabase
      .channel(`trip-itinerary-${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "stops",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "route_legs",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "trip_members",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "trips",
          filter: `id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expenses",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "expense_splits",
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "settlement_plans",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "settlement_transactions",
          filter: `trip_id=eq.${tripId}`,
        },
        triggerRefresh
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnectionStatus("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setConnectionStatus("offline");
        } else {
          setConnectionStatus("connecting");
        }
      });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [tripId, enabled]);

  return { connectionStatus };
}
