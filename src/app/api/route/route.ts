import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateRouteLeg } from "@/lib/maps/routing";
import {
  latitudeSchema,
  longitudeSchema,
  transportModeSchema,
} from "@/lib/validations/itinerary";

const routeRequestSchema = z.object({
  from: z.object({
    latitude: latitudeSchema,
    longitude: longitudeSchema,
  }),
  to: z.object({
    latitude: latitudeSchema,
    longitude: longitudeSchema,
  }),
  transportMode: transportModeSchema,
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = routeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid route calculation request.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await calculateRouteLeg(
      parsed.data.from,
      parsed.data.to,
      parsed.data.transportMode
    );

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        distanceMeters: null,
        durationSeconds: null,
        geometry: null,
        provider: "osrm",
        status: "error",
        errorMessage:
          error instanceof Error ? error.message : "Failed to compute route",
      },
      { status: 500 }
    );
  }
}
