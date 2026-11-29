import { useQuery } from "@tanstack/react-query";
import { format, startOfISOWeek, subWeeks, getISOWeek } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isTimedExercise } from "@/lib/exerciseNames";
import { timedWeeklyVolume } from "@/lib/timedExercises";

/** Grip/core/carry volume per week: seconds and weight × seconds, kept apart from the main lifts. */
export function TimedVolumeCard({ athleteId }: { athleteId: string }) {
  const from = format(startOfISOWeek(subWeeks(new Date(), 11)), "yyyy-MM-dd");
  const q = useQuery({
    queryKey: ["timed-volume", athleteId, from],
    queryFn: async () => {
      const { data, error } = await supabase.from("training_logs")
        .select("date, exercise, reps, weight_kg, is_warmup_reference")
        .eq("athlete_id", athleteId).gte("date", from).limit(5000);
      if (error) throw error;
      return (data ?? []).filter((r) => !r.is_warmup_reference && isTimedExercise(r.exercise))
        .map((r) => ({ date: r.date, reps: r.reps, weight_kg: Number(r.weight_kg) }));
    },
  });
  const weeks = timedWeeklyVolume(q.data ?? [], (d) => format(startOfISOWeek(new Date(d + "T12:00:00")), "yyyy-MM-dd"));
  if (!q.data || weeks.length === 0) return null;
  const maxKs = Math.max(1, ...weeks.map((w) => w.kgSeconds || w.seconds));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Grepp, bål och bärövningar</CardTitle>
        <CardDescription>Tid under belastning per vecka (vikt × sekunder). Räknas separat från böj, bänk och mark.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1.5">
        {weeks.map((w) => (
          <div key={w.week} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs">
            <span className="text-muted-foreground">v{getISOWeek(new Date(w.week + "T12:00:00"))}</span>
            <div className="h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${((w.kgSeconds || w.seconds) / maxKs) * 100}%` }} /></div>
            <span className="whitespace-nowrap">{w.sets} set · {w.seconds} sek{w.kgSeconds > 0 ? ` · ${Math.round(w.kgSeconds).toLocaleString("sv-SE")} kg·s` : ""}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
