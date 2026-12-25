import { useEffect, useState } from "react";
import { isSupabaseBrowserConfigured, supabaseAnon } from "@/lib/supabase";
import type { Severity } from "@/lib/types";

export interface Alert {
  id: string;
  classification_id: string | null;
  caregiver_id: string | null;
  chw_id: string | null;
  severity: Exclude<Severity, "low">;
  status: "pending" | "acknowledged" | "resolved" | "failed";
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

// The 50 newest alerts, plus any that arrive while the page is open.
export function useAlerts(): { alerts: Alert[]; loading: boolean; loadError: string | null } {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseBrowserConfigured) {
      setLoadError("The alert feed is not configured on this deployment.");
      setLoading(false);
      return;
    }
    const load = async () => {
      const { data, error } = await supabaseAnon
        .from("alerts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) setLoadError("Could not load alerts right now.");
      const loaded = (data as Alert[]) ?? [];
      // Keep alerts that arrived live while this request was running.
      setAlerts((live) => [...live.filter((a) => !loaded.some((l) => l.id === a.id)), ...loaded]);
      setLoading(false);
    };
    load();

    const channel = supabaseAnon
      .channel("alerts-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, (payload) => {
        const alert = payload.new as Alert;
        setAlerts((prev) => (prev.some((a) => a.id === alert.id) ? prev : [alert, ...prev]));
      })
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, []);

  return { alerts, loading, loadError };
}
