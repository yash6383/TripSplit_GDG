import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorDisplayProps {
  title?: string;
  message: string;
}

export function ErrorDisplay({
  title = "Something went wrong",
  message,
}: ErrorDisplayProps) {
  return (
    <Card
      role="alert"
      className="border-rose-200 bg-rose-50/70 text-rose-900 shadow-none"
    >
      <CardContent className="flex items-start gap-3 p-4">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
          aria-hidden="true"
        />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="mt-0.5 text-sm text-rose-800">{message}</p>
        </div>
      </CardContent>
    </Card>
  );
}
