import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { addDays, format, parseISO } from "date-fns";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAthleteBaselines } from "@/hooks/useAthleteBaselines";
import { cn } from "@/lib/utils";
import { planSessionDates } from "@/lib/planOverlaps";
import { prePublishChecks, type CheckArea, type CheckWeek } from "@/lib/publishCheck";
import { useRoundingStep } from "@/hooks/useRoundingStep";
import { LIFTS, LIFT_LABEL_SV } from "@/lib/liftMetrics";
import type { CompLift } from "@/lib/liftIdentity";
import { liftOutcomes, reductionPatches, topWeight, REDUCTION_STEPS, type LiftOutcome, type ReviewLogRow, type ReviewPlanRow, type Verdict } from "@/lib/publishReview";

const EX_FIELDS =
  "id, push_main, push_lift, exercise, variation, target_sets, target_reps, target_rpe, target_rir, target_pct, target_weight_kg, intensity_metric, is_technique, builder_lift";
const AREAS: CheckArea[] = ["Pass", "Vikter", "Volym", "Återhämtning", "Krockar"];

type WeekRow = {
  id: string;
  week_start_date: string;
  is_deload: boolean | null;
  training_phase: string | null;
  notes: string | null;
  planned_sessions: Array<{ day_of_week: number | null; title: string | null; planned_exercises: CheckWeek["sessions"][number]["exercises"] }>;
};
const planRows = (w: WeekRow | null): ReviewPlanRow[] => (w?.planned_sessions ?? []).flatMap((s) => (s.planned_exercises ?? []) as unknown as ReviewPlanRow[]);
const kg = (n: number) => `${String(n).replace(".", ",")} kg`;
const rpeText = (n: number) => String(n).replace(".", ",");
const VERDICT: Record<Verdict, { label: string; color: string }> = {
  notLogged: { label: "Inte loggat", color: "bg-muted-foreground/40" },
  easy: { label: "Lättare än planerat", color: "bg-sky-500" },
  onTarget: { label: "Som planerat", color: "bg-emerald-500" },
  slightlyHeavy: { label: "Lite tyngre än planerat", color: "bg-amber-500" },
  heavy: { label: "Tyngre än planerat", color: "bg-destructive" },
};

/** Loggad RPE mot planerad, på en skala från −1,5 till +1,5. */
function RpeTrack({ o }: { o: LiftOutcome }) {
  const pos = o.rpeDiff == null ? null : Math.max(0, Math.min(100, ((o.rpeDiff + 1.5) / 3) * 100));
  return (
    <div className="relative mt-1.5 h-2 rounded-full bg-muted" role="img" aria-label={o.rpeDiff == null ? "Ingen loggad RPE" : `Loggad RPE ${o.rpeDiff > 0 ? "+" : ""}${rpeText(o.rpeDiff)} mot planerad`}>
      <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
      {pos != null && <span className={cn("absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-background", VERDICT[o.verdict].color)} style={{ left: `${pos}%` }} />}
    </div>
  );
}

const toCheckWeek = (w: WeekRow): CheckWeek => ({
  week_start_date: w.week_start_date,
  is_deload: w.is_deload,
  training_phase: w.training_phase,
  notes: w.notes,
  sessions: (w.planned_sessions ?? []).map((s) => ({ day_of_week: s.day_of_week, title: s.title, exercises: s.planned_exercises ?? [] })),
});

/** Samlad kontroll av vikter, volym, återhämtning och krockar innan en vecka publiceras. */
export function PublishCheckDialog({
  open,
  onOpenChange,
  athleteId,
  mesocycleId,
  weekId,
  onConfirm,
  pending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  athleteId: string;
  mesocycleId: string;
  weekId: string;
  onConfirm: () => void;
  pending?: boolean;
}) {
  const baselinesQuery = useAthleteBaselines(athleteId);
  const qc = useQueryClient();
  const step = useRoundingStep(athleteId);
  const [cuts, setCuts] = useState<Partial<Record<CompLift, number>>>({});
  const dataQuery = useQuery({
    queryKey: ["publish-check", weekId],
    enabled: open,
    staleTime: 0,
    queryFn: async () => {
      const sel = `id, week_start_date, is_deload, training_phase, notes, planned_sessions(day_of_week, title, planned_exercises(${EX_FIELDS}))`;
      const { data: week, error } = await supabase.from("week_plans").select(sel).eq("id", weekId).single();
      if (error) throw error;
      const start = (week as unknown as WeekRow).week_start_date;
      const from = format(addDays(parseISO(start), -7), "yyyy-MM-dd");
      const to = format(addDays(parseISO(start), 7), "yyyy-MM-dd");
      const end = format(addDays(parseISO(start), 6), "yyyy-MM-dd");
      const [prevRes, othersRes, unavailRes] = await Promise.all([
        supabase
          .from("week_plans")
          .select(sel)
          .eq("mesocycle_id", mesocycleId)
          .lt("week_start_date", start)
          .order("week_start_date", { ascending: false })
          .limit(1),
        supabase
          .from("week_plans")
          .select("mesocycle_id, status, week_start_date, mesocycles!inner(name, status), planned_sessions(day_of_week, title, planned_exercises(id))")
          .eq("athlete_id", athleteId)
          .neq("mesocycle_id", mesocycleId)
          .neq("mesocycles.status", "archived")
          .gte("week_start_date", from)
          .lte("week_start_date", to),
        supabase
          .from("athlete_unavailability")
          .select("start_date, end_date, reason")
          .eq("athlete_id", athleteId)
          .lte("start_date", end)
          .gte("end_date", start),
      ]);
      if (prevRes.error) throw prevRes.error;
      if (othersRes.error) throw othersRes.error;
      if (unavailRes.error) throw unavailRes.error;
      const prevIds = planRows(((prevRes.data ?? [])[0] as unknown as WeekRow | undefined) ?? null).map((r) => r.id);
      const logsRes = prevIds.length
        ? await supabase.from("training_logs").select("planned_exercise_id, reps, weight_kg, rpe, rir, is_warmup_reference, is_technique").eq("athlete_id", athleteId).in("planned_exercise_id", prevIds)
        : { data: [] as ReviewLogRow[], error: null };
      if (logsRes.error) throw logsRes.error;
      const plans = planSessionDates(
        (othersRes.data ?? []).map((w) => ({
          mesocycle_id: w.mesocycle_id,
          mesocycle_name: (w.mesocycles as unknown as { name: string }).name,
          status: w.status,
          week_start_date: w.week_start_date,
          sessions: (w.planned_sessions ?? []).map((s) => ({ day_of_week: s.day_of_week, title: s.title, exerciseCount: (s.planned_exercises ?? []).length })),
        })),
      );
      return {
        week: week as unknown as WeekRow,
        prev: ((prevRes.data ?? [])[0] as unknown as WeekRow | undefined) ?? null,
        prevLogs: (logsRes.data ?? []) as ReviewLogRow[],
        otherPlanDates: [...plans.values()].flatMap((p) => p.dates.map((d) => ({ ...d, name: p.name }))),
        unavailability: (unavailRes.data ?? []).map((u) => ({ startDate: String(u.start_date).slice(0, 10), endDate: String(u.end_date).slice(0, 10), reason: String(u.reason) })),
      };
    },
  });

  const findings = useMemo(() => {
    if (!dataQuery.data || !baselinesQuery.data) return null;
    const d = dataQuery.data;
    return prePublishChecks({
      week: toCheckWeek(d.week),
      previousWeek: d.prev ? toCheckWeek(d.prev) : null,
      baselines: baselinesQuery.data,
      otherPlanDates: d.otherPlanDates,
      unavailability: d.unavailability,
      today: format(new Date(), "yyyy-MM-dd"),
    });
  }, [dataQuery.data, baselinesQuery.data]);

  const weekRows = useMemo(() => planRows(dataQuery.data?.week ?? null), [dataQuery.data]);
  const outcomes = useMemo(() => (dataQuery.data?.prev ? liftOutcomes(planRows(dataQuery.data.prev), dataQuery.data.prevLogs) : []), [dataQuery.data]);
  const liftRows = LIFTS.map((lift) => ({ lift, top: topWeight(weekRows, lift), outcome: outcomes.find((o) => o.lift === lift) ?? null })).filter((r) => r.top != null || r.outcome);
  const patches = LIFTS.flatMap((lift) => reductionPatches(weekRows, lift, cuts[lift] ?? 0, step));
  const lower = useMutation({
    mutationFn: async () => {
      for (const p of patches) {
        const { error } = await supabase.from("planned_exercises").update({ target_weight_kg: p.to }).eq("id", p.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      setCuts({});
      qc.invalidateQueries({ queryKey: ["publish-check", weekId] });
      qc.invalidateQueries({ queryKey: ["week-sessions", weekId] });
      qc.invalidateQueries({ queryKey: ["meso-weeks", mesocycleId] });
      toast.success("Veckans vikter är sänkta");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const warnCount = findings?.filter((f) => f.level === "warn").length ?? 0;
  const loading = dataQuery.isLoading || baselinesQuery.isLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kontroll före publicering</DialogTitle>
          <DialogDescription>
            Vikter, volym, återhämtning och krockar med andra planer. Inget ändras om du inte själv sänker vikterna nedan.
          </DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-muted-foreground">Kontrollerar…</p>}
        {dataQuery.isError && <p className="text-sm text-destructive">Kontrollen kunde inte köras: {(dataQuery.error as Error).message}</p>}
        {dataQuery.data && liftRows.length > 0 && (
          <div className="space-y-2 rounded-md border border-border p-3" data-testid="publish-review">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">Så gick förra veckan</p>
            {!dataQuery.data.prev && <p className="text-xs text-muted-foreground">Blockets första vecka, så det finns inget att jämföra med.</p>}
            {liftRows.map(({ lift, top, outcome: o }) => {
              const cut = cuts[lift] ?? 0;
              const next = reductionPatches(weekRows, lift, cut, step).find((p) => p.from === top)?.to;
              return (
                <div key={lift} className="border-t border-border pt-2 first:border-t-0 first:pt-0" data-testid={`publish-review-${lift}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-sm font-medium capitalize">{LIFT_LABEL_SV[lift]}</span>
                    {o && <span className="flex items-center gap-1.5 text-xs"><span className={cn("h-2 w-2 rounded-full", VERDICT[o.verdict].color)} />{VERDICT[o.verdict].label}</span>}
                  </div>
                  {o && (
                    <>
                      <p className="text-xs text-muted-foreground">
                        Plan {o.plannedSets}×{o.plannedReps} @ RPE {rpeText(o.plannedRpe)}{o.plannedKg ? ` · ${kg(o.plannedKg)}` : ""}
                        {o.loggedSets > 0 && <> · Loggat {o.loggedSets} set{o.loggedKg ? ` · ${kg(o.loggedKg)}` : ""}{o.loggedRpe != null ? ` · RPE ${rpeText(o.loggedRpe)}` : ""}{o.missedReps ? " · missade reps" : ""}</>}
                      </p>
                      <RpeTrack o={o} />
                      <div className="mt-0.5 flex justify-between text-[10px] text-muted-foreground"><span>lättare</span><span>planerad RPE</span><span>tyngre</span></div>
                    </>
                  )}
                  {top != null && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-xs">Denna vecka: <b>{next ? `${kg(top)} → ${kg(next)}` : kg(top)}</b></span>
                      {REDUCTION_STEPS.map((pct) => (
                        <Button key={pct} type="button" size="sm" variant={cut === pct ? "default" : "outline"} className="h-7 px-2 text-xs" aria-pressed={cut === pct}
                          aria-label={pct === 0 ? `Behåll vikterna i ${LIFT_LABEL_SV[lift]}` : `Sänk ${LIFT_LABEL_SV[lift]} ${rpeText(pct)} %`}
                          onClick={() => setCuts((c) => ({ ...c, [lift]: pct }))}>
                          {pct === 0 ? "Behåll" : `−${rpeText(pct)} %`}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {patches.length > 0 && (
              <Button type="button" size="sm" className="w-full" onClick={() => lower.mutate()} disabled={lower.isPending}>
                Spara sänkningen ({patches.length} {patches.length === 1 ? "rad" : "rader"})
              </Button>
            )}
            <p className="text-[11px] text-muted-foreground">Sänkningen gäller bara den här veckans föreslagna vikter. Procentrader, push och byggövningar rörs inte.</p>
          </div>
        )}
        {findings && findings.length === 0 && (
          <p className="flex items-center gap-2 text-sm" data-testid="publish-check-ok">
            <CheckCircle2 className="h-4 w-4 text-primary" /> Inga anmärkningar. Veckan är redo att publiceras.
          </p>
        )}
        {findings && findings.length > 0 && (
          <div className="space-y-3" data-testid="publish-check-findings">
            {AREAS.map((area) => {
              const list = findings.filter((f) => f.area === area);
              if (!list.length) return null;
              return (
                <div key={area}>
                  <p className="mb-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{area}</p>
                  <ul className="space-y-1.5">
                    {list.map((f, i) => (
                      <li key={i} className={cn("flex gap-2 text-sm", f.level === "warn" ? "text-foreground" : "text-muted-foreground")}>
                        {f.level === "warn" ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-label="Varning" />
                        ) : (
                          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-label="Info" />
                        )}
                        <span>{f.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Tillbaka och ändra
          </Button>
          <Button onClick={onConfirm} disabled={(loading && !dataQuery.isError) || pending || lower.isPending || patches.length > 0} title={patches.length > 0 ? "Spara eller ångra sänkningen först" : undefined}>
            {warnCount > 0 ? "Publicera ändå" : "Publicera"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
