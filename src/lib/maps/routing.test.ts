import { describe, expect, it, vi } from "vitest";
import { fetchOsrmRoute } from "@/lib/maps/providers/osrm";
import { calculateRouteLeg } from "@/lib/maps/routing";

const delhi = { latitude: 28.6139, longitude: 77.209 };
const agra = { latitude: 27.1767, longitude: 78.0081 };

describe("Routing engine and provider error handling", () => {
  it("parses a valid OSRM driving route response", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        code: "Ok",
        routes: [
          {
            distance: 233450.4,
            duration: 13240.2,
            geometry: {
              type: "LineString",
              coordinates: [
                [77.209, 28.6139],
                [78.0081, 27.1767],
              ],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const result = await fetchOsrmRoute(delhi, agra, "car", mockFetch);
    expect(result.status).toBe("calculated");
    expect(result.provider).toBe("osrm");
    expect(result.distanceMeters).toBe(233450);
    expect(result.durationSeconds).toBe(13240);
    expect(result.geometry?.coordinates).toHaveLength(2);
  });

  it("handles missing route gracefully without fabricating data", async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        code: "NoRoute",
        routes: [],
        message: "Impossible route between points",
      }),
    })) as unknown as typeof fetch;

    const result = await fetchOsrmRoute(delhi, agra, "walking", mockFetch);
    expect(result.status).toBe("unavailable");
    expect(result.distanceMeters).toBeNull();
    expect(result.geometry).toBeNull();
  });

  it("handles network failure gracefully", async () => {
    const mockFetch = vi.fn(async () => {
      throw new Error("Network down");
    }) as unknown as typeof fetch;

    const result = await fetchOsrmRoute(delhi, agra, "bike", mockFetch);
    expect(result.status).toBe("error");
    expect(result.errorMessage).toContain("Network down");
  });

  it("marks bus, train, and flight as manual without calling OSRM or fabricating data", async () => {
    for (const mode of ["bus", "train", "flight"] as const) {
      const result = await calculateRouteLeg(delhi, agra, mode);
      expect(result.status).toBe("manual");
      expect(result.provider).toBe("manual");
      expect(result.distanceMeters).toBeNull();
      expect(result.durationSeconds).toBeNull();
      expect(result.geometry).toBeNull();
    }
  });
});
