import type { GeocodingResult } from "@/types/route";
import { searchNominatim } from "@/lib/maps/providers/nominatim";

export interface GeocodingProvider {
  search(query: string, limit?: number): Promise<GeocodingResult[]>;
}

const defaultProvider: GeocodingProvider = {
  search: searchNominatim,
};

export async function searchLocations(
  query: string,
  limit = 6,
  provider: GeocodingProvider = defaultProvider
): Promise<GeocodingResult[]> {
  return provider.search(query, limit);
}
