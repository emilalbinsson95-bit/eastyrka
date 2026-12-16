import { useMemo } from "react";
import { Gauge } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { deloadAdvice, loadResponse, type DeloadLevel, type ResponseVerdict } from "@/lib/loadResponse";
import type { ChartLog } from "@/lib/chartMetrics";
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

const VERDICT: Record<ResponseVerdict, { label: string; help: string; color: string }> = {
  insufficient: { label: "För lite att läsa av", help: "Det behövs sex veckors loggade set och mätpass i minst ett tävlingslyft både före och under de senaste två veckorna.", color: "bg-muted text-muted-foreground border-border" },
  tooHard: { label: "Kan vara för hårt", help: "Belastningen har gått upp och den uppmätta styrkan har gått ned. Överväg färre set eller en lättare vecka.", color: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30" },
  dropWithoutLoad: { label: "Styrkan sjunker utan högre belastning", help: "Träningen har inte ökat, så orsaken finns troligen utanför passen. Fråga om sömn, stress och mat.", color: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
  tolerating: { label: "Tål den högre belastningen", help: "Belastningen har gått upp och styrkan håller sig eller ökar.", color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  responding: { label: "Svarar bra", help: "Styrkan ökar på ungefär samma belastning som tidigare.", color: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  steady: { label: "Inget tydligt utslag", help: "Varken belastning eller styrka har rört sig tillräckligt för att säga något.", color: "bg-muted text-muted-foreground border-border" },
};
const DELOAD: Record<DeloadLevel, { label: string; help: string; color: string }> = {
  insufficient: { label: "För lite för avlastningsråd", help: "Logga några veckor till och minst ett jämförbart mätpass före och under perioden.", color: "border-border bg-muted/30" },
  recommended: { label: "Avlastning bör övervägas", help: "Belastningen är högre och styrketappet är upprepat, finns i flera lyft eller stöds av sämre dagsform. Överväg en lättare vecka och följ upp de första arbetspassen efteråt.", color: "border-rose-500/40 bg-rose-500/10" },
  lighter: { label: "Börja med ett lättare pass", help: "Belastningen är högre och styrkan har sjunkit, men underlaget är tunt. Lätta nästa pass och mät igen innan du ändrar hela veckan.", color: "border-amber-500/40 bg-amber-500/10" },
  recovery: { label: "Kolla återhämtningen först", help: "Styrkan sjunker utan att träningsbelastningen har ökat. Fråga om sömn, stress, mat och sjukdom innan du avlastar.", color: "border-amber-500/40 bg-amber-500/10" },
  notNow: { label: "Ingen avlastningssignal just nu", help: "Belastning och uppmätt styrka visar inte den kombination som motiverar en avlastningsvecka.", color: "border-border bg-muted/30" },
};
const COMP_LABEL = { squat: "Böj", bench: "Bänk", deadlift: "Mark" } as const;
const signed = (n: number, digits = 1) => `${n > 0 ? "+" : ""}${n.toLocaleString("sv-SE", { maximumFractionDigits: digits })}`;

function LoadResponseSection({ logs, readiness }: { logs: ChartLog[]; readiness: { date: string; daily_form: number | null }[] }) {
  const r = useMemo(() => loadResponse(logs, readiness), [logs, readiness]);
  const v = VERDICT[r.verdict];
  const level = deloadAdvice(r);
  const advice = DELOAD[level];
  return (
    <div className="space-y-2 rounded-lg border border-border p-3" data-testid="load-response">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">Svar på belastningen · bara coach</div>
      <div className={cn("space-y-1 rounded-md border p-3", advice.color)} data-testid="deload-advice" role={level === "recommended" ? "alert" : "status"}>
        <p className="font-semibold">{advice.label}</p>
        <p className="text-sm text-muted-foreground">{advice.help}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className={cn("inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold", v.color)}>{v.label}</div>
        <p className="text-sm text-muted-foreground">{v.help}</p>
      </div>
      <ul className="space-y-1 text-sm">
        <li>Belastning senaste två veckorna: {r.loadRatio != null ? `${signed(Math.round((r.loadRatio - 1) * 100), 0)} % mot de fyra veckorna innan` : "för lite att jämföra med"}</li>
        {r.lifts.map((l) => (
          <li key={l.key}>{COMP_LABEL[l.lift]} ({l.exercise}): beräknat max {signed(l.changePct)} % · {l.recentSessions} mätpass mot {l.earlierSessions}</li>
        ))}
        <li>
          Dagsform: {r.formChange != null ? `${signed(r.formChange)} mot det vanliga${r.formSupports ? ", pekar åt samma håll som en för hård period" : ""}` : "för få svar"}
        </li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Styrkan avgör utslaget; ändringar under 2 % räknas som brus. Dagsformen visas bara som stöd. Inget i programmet ändras av det här.
      </p>
    </div>
  );
}

export function LifterLoadCard({ logs, readiness = [], coachView = false }: { logs: (LoadSet & ChartLog)[]; readiness?: { date: string; daily_form: number | null }[]; coachView?: boolean }) {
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
          Varje set räknas som tid under belastning × intensitet i kvadrat, där intensiteten är setets andel av max enligt reps och RPE. 1 poäng motsvarar ett böjset på 5 reps på RPE 8. Bänk väger 0,75 och assistans 0,5.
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
          <Tile label="Poäng" value={fmt(status.recent.total)} usual={status.usual.total > 0 ? fmt(status.usual.total) : null} diff={pctDiff(status.recent.total, status.usual.total)} />
          <Tile label="Tonnage" value={`${fmt(status.recent.tonnageKg / 1000)} ton`} usual={status.usual.tonnageKg > 0 ? `${fmt(status.usual.tonnageKg / 1000)} ton` : null} diff={pctDiff(status.recent.tonnageKg, status.usual.tonnageKg)} />
          <Tile label="Intensitet" value={status.recent.intensityPct != null ? `${Math.round(status.recent.intensityPct)} %` : "–"} usual={status.usual.intensityPct != null ? `${Math.round(status.usual.intensityPct)} %` : null} diff={null} />
          <Tile label="Tid under belastning" value={`${Math.round(status.recent.minutes)} min`} usual={status.usual.minutes > 0 ? `${Math.round(status.usual.minutes)} min` : null} diff={pctDiff(status.recent.minutes, status.usual.minutes)} />
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
          {LOAD_LIFTS.map((lift) => {
            const diff = pctDiff(status.recent[lift], status.usual[lift]);
            return (
              <div key={lift} className="flex items-baseline justify-between gap-2 border-b border-border py-1">
                <span className="text-muted-foreground">{LIFT_LABEL[lift]}</span>
                <span className="font-medium">{fmt(status.recent[lift])}{diff != null ? <span className="ml-1 text-xs font-normal text-muted-foreground">{diff > 0 ? "+" : ""}{diff} %</span> : null}</span>
              </div>
            );
          })}
        </div>

        {coachView ? <LoadResponseSection logs={logs} readiness={readiness} /> : null}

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
          Staplarna visar poäng per vecka, måndag till söndag. Siffrorna ovanför gäller de senaste sju dagarna mot snittet för de fyra veckorna innan. Intensitet är snittet i böj, bänk och mark. Tiden är uppskattad: 3 sekunder per rep upp till RPE 6 och upp till 5 sekunder på RPE 10. Bara loggade set räknas.
        </p>
      </CardContent>
    </Card>
  );
}

const pctDiff = (now: number, usual: number) => (usual > 0 ? Math.round((now / usual - 1) * 100) : null);

function Tile({ label, value, usual, diff }: { label: string; value: string; usual: string | null; diff: number | null }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">
        {usual ? `vanlig vecka ${usual}` : "inget att jämföra med"}{diff != null ? ` · ${diff > 0 ? "+" : ""}${diff} %` : ""}
      </div>
    </div>
  );
}
