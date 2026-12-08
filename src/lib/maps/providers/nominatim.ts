import type { GeocodingResult } from "@/types/route";
import { isValidCoordinates } from "@/lib/maps/map-utils";

interface NominatimItem {
  place_id: number;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map<
  string,
  { expiresAt: number; results: GeocodingResult[] }
>();

export async function searchNominatim(
  rawQuery: string,
  limit = 6
): Promise<GeocodingResult[]> {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return [];
  }

  const cacheKey = `${query.toLowerCase()}::${limit}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.results;
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", String(limit));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": "TripSplit-Hackathon/1.0 (collaborative-trip-planner)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Nominatim responded with status ${response.status}`);
    }

    const data = (await response.json()) as NominatimItem[];
    if (!Array.isArray(data)) {
      return [];
    }

    const results: GeocodingResult[] = [];
    for (const item of data) {
      const latitude = Number.parseFloat(item.lat);
      const longitude = Number.parseFloat(item.lon);
      if (!isValidCoordinates(latitude, longitude)) continue;

      const shortName =
        item.name?.trim() || item.display_name.split(",")[0]?.trim() || query;

      results.push({
        id: String(item.place_id),
        name: shortName,
        address: item.display_name,
        latitude,
        longitude,
        provider: "nominatim",
      });
    }

    cache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      results,
    });

    return results;
  } finally {
    clearTimeout(timeout);
  }
}
