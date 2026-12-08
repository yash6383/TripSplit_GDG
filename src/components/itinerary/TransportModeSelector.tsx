"use client";

import {
  Bike,
  Bus,
  Car,
  Footprints,
  Plane,
  TrainFront,
} from "lucide-react";
import type { TransportMode } from "@/types";
import { isAutomatedRoutingMode } from "@/lib/maps/map-utils";
import { cn } from "@/lib/utils";

const MODES: {
  value: TransportMode;
  label: string;
  icon: typeof Car;
}[] = [
  { value: "car", label: "Car", icon: Car },
  { value: "bus", label: "Bus", icon: Bus },
  { value: "train", label: "Train", icon: TrainFront },
  { value: "flight", label: "Flight", icon: Plane },
  { value: "bike", label: "Bike", icon: Bike },
  { value: "walking", label: "Walk", icon: Footprints },
];

interface TransportModeSelectorProps {
  value: TransportMode;
  onChange: (mode: TransportMode) => void;
  disabled?: boolean;
}

export function TransportModeSelector({
  value,
  onChange,
  disabled,
}: TransportModeSelectorProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Transport mode">
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const active = value === mode.value;
          return (
            <button
              key={mode.value}
              type="button"
              disabled={disabled}
              onClick={() => onChange(mode.value)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition",
                active
                  ? "border-teal-600 bg-teal-50 text-teal-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                disabled && "cursor-not-allowed opacity-50"
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {mode.label}
            </button>
          );
        })}
      </div>
      {!isAutomatedRoutingMode(value) && (
        <p className="text-[11px] text-amber-700">
          Manual planning mode: automated road routing is not available for{" "}
          {value}.
        </p>
      )}
    </div>
  );
}
