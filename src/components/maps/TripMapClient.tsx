"use client";

import { useEffect } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { RouteLeg, TransportMode, TripStop } from "@/types";
import { formatDistance, formatDuration } from "@/lib/maps/map-utils";

interface TripMapClientProps {
  stops: TripStop[];
  legs: RouteLeg[];
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
}

const MODE_COLORS: Record<TransportMode, { color: string; dashArray?: string }> = {
  car: { color: "#0d9488" },
  bike: { color: "#0284c7", dashArray: "6 6" },
  walking: { color: "#10b981", dashArray: "3 6" },
  bus: { color: "#64748b", dashArray: "8 8" },
  train: { color: "#6366f1", dashArray: "8 8" },
  flight: { color: "#f59e0b", dashArray: "4 10" },
};

function createNumberedIcon(number: number, isSelected: boolean) {
  return L.divIcon({
    className: "tripsplit-stop-marker",
    html: `<div style="
      width: 28px;
      height: 28px;
      border-radius: 9999px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      color: #ffffff;
      background: ${isSelected ? "#0f172a" : "#0d9488"};
      border: 2px solid #ffffff;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
    ">${number}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function FitBoundsController({ stops }: { stops: TripStop[] }) {
  const map = useMap();

  useEffect(() => {
    if (stops.length === 0) return;
    if (stops.length === 1) {
      map.setView([stops[0].latitude, stops[0].longitude], 11);
      return;
    }

    const bounds = L.latLngBounds(
      stops.map((s) => [s.latitude, s.longitude] as [number, number])
    );
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
  }, [map, stops]);

  return null;
}

export default function TripMapClient({
  stops,
  legs,
  selectedStopId,
  onSelectStop,
}: TripMapClientProps) {
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const defaultCenter: [number, number] =
    stops.length > 0
      ? [stops[0].latitude, stops[0].longitude]
      : [23.5937, 78.9629]; // India center fallback when no stops yet

  return (
    <MapContainer
      center={defaultCenter}
      zoom={5}
      className="h-full w-full rounded-xl z-0"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <FitBoundsController stops={stops} />

      {legs.map((leg) => {
        const from = stopMap.get(leg.fromStopId);
        const to = stopMap.get(leg.toStopId);
        if (!from || !to) return null;

        const style = MODE_COLORS[leg.transportMode] ?? MODE_COLORS.car;
        const positions: [number, number][] =
          leg.geometry?.coordinates && leg.geometry.coordinates.length >= 2
            ? leg.geometry.coordinates.map(([lon, lat]) => [lat, lon])
            : [
                [from.latitude, from.longitude],
                [to.latitude, to.longitude],
              ];

        const isManualOrPending = leg.routeStatus !== "calculated";

        return (
          <Polyline
            key={leg.id}
            positions={positions}
            pathOptions={{
              color: style.color,
              weight: isManualOrPending ? 3 : 4,
              opacity: isManualOrPending ? 0.65 : 0.9,
              dashArray: isManualOrPending
                ? style.dashArray ?? "6 6"
                : style.dashArray,
            }}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-semibold text-slate-900">
                  {from.name} &rarr; {to.name}
                </p>
                <p className="mt-0.5 capitalize text-slate-600">
                  Mode: {leg.transportMode}
                </p>
                {leg.routeStatus === "calculated" ? (
                  <p className="mt-0.5 text-teal-700">
                    {formatDistance(leg.distanceMeters)} &middot;{" "}
                    {formatDuration(leg.durationSeconds)} (est.)
                  </p>
                ) : (
                  <p className="mt-0.5 text-amber-700">
                    Manual / straight-line reference
                  </p>
                )}
              </div>
            </Popup>
          </Polyline>
        );
      })}

      {stops.map((stop, index) => (
        <Marker
          key={stop.id}
          position={[stop.latitude, stop.longitude]}
          icon={createNumberedIcon(index + 1, stop.id === selectedStopId)}
          eventHandlers={{
            click: () => onSelectStop(stop.id),
          }}
        >
          <Popup>
            <div className="text-xs">
              <p className="font-semibold text-slate-900">
                #{index + 1} {stop.name}
              </p>
              {stop.address && (
                <p className="mt-0.5 max-w-[200px] text-slate-600">
                  {stop.address}
                </p>
              )}
              {stop.notes && (
                <p className="mt-1 italic text-slate-500">{stop.notes}</p>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
