"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function TripMapClient({
  stops,
  legs,
  selectedStopId,
  onSelectStop,
}: TripMapClientProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectStop);

  useEffect(() => {
    onSelectRef.current = onSelectStop;
  }, [onSelectStop]);

  // Initialize Leaflet map once and cleanly destroy on unmount (React 19 StrictMode safe)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: [23.5937, 78.9629],
      zoom: 5,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      layerGroup.clearLayers();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Update markers, polylines, and map bounds whenever stops/legs/selection change
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();
    const stopMap = new Map(stops.map((s) => [s.id, s]));

    for (const leg of legs) {
      const from = stopMap.get(leg.fromStopId);
      const to = stopMap.get(leg.toStopId);
      if (!from || !to) continue;

      const style = MODE_COLORS[leg.transportMode] ?? MODE_COLORS.car;
      const positions: [number, number][] =
        leg.geometry?.coordinates && leg.geometry.coordinates.length >= 2
          ? leg.geometry.coordinates.map(([lon, lat]) => [lat, lon])
          : [
              [from.latitude, from.longitude],
              [to.latitude, to.longitude],
            ];

      const isManualOrPending = leg.routeStatus !== "calculated";
      const polyline = L.polyline(positions, {
        color: style.color,
        weight: isManualOrPending ? 3 : 4,
        opacity: isManualOrPending ? 0.65 : 0.9,
        dashArray: isManualOrPending
          ? style.dashArray ?? "6 6"
          : style.dashArray,
      });

      const detailsHtml =
        leg.routeStatus === "calculated"
          ? `<p style="margin:2px 0 0;color:#0f766e;">${escapeHtml(
              formatDistance(leg.distanceMeters)
            )} &middot; ${escapeHtml(formatDuration(leg.durationSeconds))} (est.)</p>`
          : `<p style="margin:2px 0 0;color:#b45309;">Manual / straight-line reference</p>`;

      polyline.bindPopup(
        `<div style="font-size:12px;">
          <p style="margin:0;font-weight:600;color:#0f172a;">${escapeHtml(
            from.name
          )} &rarr; ${escapeHtml(to.name)}</p>
          <p style="margin:2px 0 0;color:#475569;text-transform:capitalize;">Mode: ${escapeHtml(
            leg.transportMode
          )}</p>
          ${detailsHtml}
        </div>`
      );

      polyline.addTo(layerGroup);
    }

    stops.forEach((stop, index) => {
      const marker = L.marker([stop.latitude, stop.longitude], {
        icon: createNumberedIcon(index + 1, stop.id === selectedStopId),
      });

      marker.on("click", () => {
        onSelectRef.current(stop.id);
      });

      const addressHtml = stop.address
        ? `<p style="margin:2px 0 0;max-width:200px;color:#475569;">${escapeHtml(
            stop.address
          )}</p>`
        : "";
      const notesHtml = stop.notes
        ? `<p style="margin:4px 0 0;font-style:italic;color:#64748b;">${escapeHtml(
            stop.notes
          )}</p>`
        : "";

      marker.bindPopup(
        `<div style="font-size:12px;">
          <p style="margin:0;font-weight:600;color:#0f172a;">#${
            index + 1
          } ${escapeHtml(stop.name)}</p>
          ${addressHtml}
          ${notesHtml}
        </div>`
      );

      marker.addTo(layerGroup);
    });

    if (stops.length === 1) {
      map.setView([stops[0].latitude, stops[0].longitude], 11);
    } else if (stops.length > 1) {
      const bounds = L.latLngBounds(
        stops.map((s) => [s.latitude, s.longitude] as [number, number])
      );
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 13 });
    }
  }, [stops, legs, selectedStopId]);

  return (
    <div
      ref={containerRef}
      className="z-0 h-full w-full rounded-xl"
      aria-label="Interactive trip route map"
    />
  );
}
