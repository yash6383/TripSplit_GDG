import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { isSupabaseConfigured } from "@/lib/env";

export default function DashboardPage() {
  const supabaseConfigured = isSupabaseConfigured();

  return <DashboardShell supabaseConfigured={supabaseConfigured} />;
}
