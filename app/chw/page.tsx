"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabaseAnon, isSupabaseBrowserConfigured } from "@/lib/supabase";
import { KpiTile } from "@/components/KpiTile";
import { AlertRow } from "@/components/AlertRow";

interface Alert {
  id: string;
  classification_id: string | null;
  caregiver_id: string;
  chw_id: string;
  severity: "critical" | "high" | "moderate";
  status: "pending" | "acknowledged" | "resolved" | "failed";
  created_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}

const SIDEBAR = [
  { label: "Dashboard", href: "/chw", active: true },
  { label: "Investigation", href: "/chw/investigate" }
];

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.round(hrs / 24);
  return `${days} d ago`;
}

export default function ChwDashboard() {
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
      setAlerts((data as Alert[]) ?? []);
      setLoading(false);
    };
    load();

    const channel = supabaseAnon
      .channel("alerts-realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "alerts" },
        (payload) => {
          setAlerts((prev) => [payload.new as Alert, ...prev]);
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, []);

  const kpi = useMemo(() => {
    const newAlerts = alerts.filter((a) => a.status === "pending").length;
    const high = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;
    const resolved = alerts.filter((a) => a.status === "resolved").length;
    return { newAlerts, total: alerts.length, high, resolved };
  }, [alerts]);

  return (
    <div className="mx-auto flex max-w-7xl gap-6 px-4 py-8 lg:px-6">
      {/* Sidebar */}
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-24 rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
          <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            CHW Console
          </p>
          <p className="px-2 text-xs text-slate-500">Demo view</p>
          <nav className="mt-3 space-y-1">
            {SIDEBAR.map((s) => (
              <Link
                key={s.label}
                href={s.href}
                className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  s.active
                    ? "bg-pulmo-blue text-white"
                    : "text-pulmo-deep hover:bg-pulmo-surface"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </nav>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 space-y-6">
        <header>
          <h1 className="text-center text-3xl font-bold tracking-tight text-pulmo-blue">
            FOR HEALTH WORKERS
          </h1>
          <p className="mt-2 text-center text-sm text-slate-600">
            A preview of the alert dashboard, using demo data only. Alerts from the demo page appear here live.
          </p>
        </header>

        {/* KPI grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiTile icon="◆" value={kpi.newAlerts} label="NEW ALERTS" accent="blue" />
          <KpiTile icon="◫" value={kpi.total} label="TOTAL ALERTS" accent="blue" />
          <KpiTile icon="!" value={kpi.high} label="HIGH RISK" sub="Critical + High" accent="red" />
          <KpiTile icon="↗" value={kpi.resolved} label="RESOLVED" accent="green" />
        </div>

        {/* Recent alerts */}
        <div>
          <section className="rounded-xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-pulmo-deep">Recent Alerts</h2>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                Demo data
              </span>
            </div>

            {loading && <p className="mt-4 text-sm text-slate-500">Loading alerts…</p>}

            {loadError && (
              <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                {loadError}
              </p>
            )}

            {!loading && !loadError && alerts.length === 0 && (
              <p className="mt-4 rounded-lg border border-dashed border-slate-200 bg-pulmo-surface p-6 text-center text-sm text-slate-500">
                No alerts yet. A demo result that needs a health worker creates one.
              </p>
            )}

            <div className="mt-4 space-y-2">
              {alerts.slice(0, 8).map((a) => (
                <AlertRow
                  key={a.id}
                  severity={a.severity}
                  title={a.classification_id ? `Cough · ${a.classification_id.slice(0, 8)}` : "Breathing and danger-sign check"}
                  location={`Caregiver ${a.caregiver_id?.slice(0, 6) ?? "—"}`}
                  timeAgo={timeAgo(a.created_at)}
                />
              ))}
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}
