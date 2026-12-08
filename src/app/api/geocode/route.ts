import { NextResponse } from "next/server";
import { searchLocations } from "@/lib/maps/geocoding";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  if (query.length < 2) {
    return NextResponse.json(
      { error: "Enter at least 2 characters to search locations." },
      { status: 400 }
    );
  }

  try {
    const results = await searchLocations(query, 6);
    return NextResponse.json({ results });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Location search provider is currently unavailable.";
    return NextResponse.json(
      { error: message, results: [] },
      { status: 502 }
    );
  }
}
