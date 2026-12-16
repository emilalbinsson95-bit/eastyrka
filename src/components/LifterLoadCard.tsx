import { useMemo } from "react";
import { Gauge } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { LOAD_LIFTS, lifterLoadStatus, weekLabel, weeklyLifterLoad, type LoadLift, type LoadSet, type LoadZone } from "@/lib/strengthLoad";

const LIFT_LABEL: Record<LoadLift, string> = { squat: "Böj", bench: "Bänk", deadlift: "Mark", accessory: "Assistans" };
const LIFT_COLOR: Record<LoadLift, string> = { squat: "var(--primary)", bench: "var(--chart-2)", deadlift: "var(--chart-3)", accessory: "var(--muted-foreground)" };

const ZONE: Record<LoadZone, { label: string; help: string; color: string }> = {
  insufficient: { label: "För lite att jämföra med", help: "Det behövs några veckors loggade set innan veckan kan jämföras med det vanliga.", color: "bg-muted text-muted-foreground border-border" },
  low: { label: "Lägre än vanligt", help: "Senaste sju dagarna ligger klart under de fyra veckorna innan. Väntat vid avlastning, toppning eller missade pass.", color: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30" },
  normal: { label: "Som vanligt", help: "Senaste sju dagarna ligger nära de fyra veckorna innan.", color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  high: { label: "Högre än vanligt", help: "Senaste sju dagarna ligger 20–50 % över de fyra veckorna innan. Stäm av mot planen.", color: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
  veryHigh: { label: "Mycket högre än vanligt", help: "Senaste sju dagarna ligger mer än 50 % över de fyra veckorna innan.", color: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30" },
};

const fmt = (n: number) => n.toLocaleString("sv-SE", { maximumFractionDigits: 1 });

export function LifterLoadCard({ logs }: { logs: LoadSet[] }) {
  const { weeks, status } = useMemo(() => ({ weeks: weeklyLifterLoad(logs, 8), status: lifterLoadStatus(logs) }), [logs]);
  const zone = ZONE[status.zone];
  const data = weeks.map((w) => ({ label: weekLabel(w.weekStart), Böj: w.squat, Bänk: w.bench, Mark: w.deadlift, Assistans: w.accessory }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-primary" />
          Belastning
        </CardTitle>
        <CardDescription>
          Räknad i tunga set. Ett set på RPE 8 i böj eller mark ger 1 poäng, RPE 6 ger 0,5 och RPE 10 ger 1,5. Bänk väger 0,75 och assistans 0,5. Procentset utan RPE räknas som RPE 7.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className={cn("inline-flex items-center rounded-full border px-3 py-1.5 text-sm font-semibold", zone.color)} data-testid="lifter-load-zone">
            {zone.label}
          </div>
          <p className="text-sm text-muted-foreground">{zone.help}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LOAD_LIFTS.map((lift) => {
            const usual = status.usual[lift];
            const diff = usual > 0 ? Math.round((status.recent[lift] / usual - 1) * 100) : null;
            return (
              <div key={lift} className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="text-xs uppercase tracking-wide text-muted-foreground">{LIFT_LABEL[lift]}</div>
                <div className="mt-1 text-xl font-semibold">{fmt(status.recent[lift])}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  vanlig vecka {fmt(usual)}{diff != null ? ` · ${diff > 0 ? "+" : ""}${diff} %` : ""}
                </div>
              </div>
            );
          })}
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="label" fontSize={11} tick={{ fill: "var(--muted-foreground)" }} />
              <YAxis fontSize={11} tick={{ fill: "var(--muted-foreground)" }} width={32} />
              <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {LOAD_LIFTS.map((lift) => (
                <Bar key={lift} dataKey={LIFT_LABEL[lift]} stackId="load" fill={LIFT_COLOR[lift]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted-foreground">
          Staplarna visar poäng per vecka, måndag till söndag. Siffrorna ovanför gäller de senaste sju dagarna mot snittet för de fyra veckorna innan. Bara loggade set räknas, så assistans som inte fylls i syns inte här.
        </p>
      </CardContent>
    </Card>
  );
}
