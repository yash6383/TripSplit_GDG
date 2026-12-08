"use client";

import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import type { GeocodingResult } from "@/types/route";
import { Button } from "@/components/ui/button";

interface LocationSearchProps {
  onSelect: (result: GeocodingResult) => void;
  placeholder?: string;
}

export function LocationSearch({
  onSelect,
  placeholder = "Search city, station, airport, or landmark...",
}: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError("Please enter at least 2 characters.");
      return;
    }

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(trimmed)}`
      );
      const data = (await res.json()) as {
        results?: GeocodingResult[];
        error?: string;
      };

      if (!res.ok) {
        setResults([]);
        setError(data.error || "Location search failed.");
        return;
      }

      setResults(data.results ?? []);
    } catch {
      setResults([]);
      setError("Network error while searching locations.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label="Search location"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
          />
        </div>
        <Button
          type="submit"
          size="sm"
          disabled={loading}
          className="bg-teal-600 text-white hover:bg-teal-700"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            "Search"
          )}
        </Button>
      </form>

      {error && (
        <p role="alert" className="text-xs text-rose-600">
          {error}
        </p>
      )}

      {!loading && searched && !error && results.length === 0 && (
        <p className="text-xs text-slate-500">
          No matching locations found. Try a more specific city or landmark name.
        </p>
      )}

      {results.length > 0 && (
        <ul
          aria-label="Location suggestions"
          className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm"
        >
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(item);
                  setResults([]);
                  setSearched(false);
                  setQuery(item.name);
                }}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition hover:bg-teal-50/70"
              >
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-600"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {item.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {item.address}
                  </p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
