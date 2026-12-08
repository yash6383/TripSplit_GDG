"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("TripSplit Error Boundary caught:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md border-rose-200 bg-white shadow-sm">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-lg text-slate-900">
            Something went wrong
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm text-slate-600">
            {error.message || "An unexpected error occurred."}
          </p>
          <div className="flex justify-center gap-2">
            <Button
              onClick={reset}
              className="bg-teal-600 text-white hover:bg-teal-700"
            >
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Try Again
            </Button>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              Dashboard
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
