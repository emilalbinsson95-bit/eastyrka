/**
 * Order of exercises inside a session: the most taxing work first.
 * Squat family → deadlift family → bench family → everything else (kept in
 * template order). Within one family the heavy row (fewer reps, higher RPE)
 * comes before volume rows (1.5 reps, byggövning, more reps).
 * Two exceptions keep a session readable: a percent ladder stays together
 * (ramp rows lightest first, then its top set), and the day's competition
 * deadlift leads when the only squat work is a variation.
 */
import type { TemplateExercise, TemplateWeek } from "@/lib/strengthTemplates";
import { isOneAndHalfRep } from "@/lib/exerciseVariants";
import { isCompLift } from "@/lib/liftIdentity";

const RAMP_NOTE = "Procenttrappa · upptrappning";
const TOP_NOTE = "Procenttrappa · toppset";
const sameLift = (a: TemplateExercise, b: TemplateExercise) => a.exercise === b.exercise && (a.variation ?? "") === (b.variation ?? "");

const NOT_MAIN = /split|bulgar|goblet|hack|pistol|step|rdl|romanian|rumänsk|stiff|good ?morning|dumbbell|hantel|db |leg press|benpress|calf|vad/i;

export function liftFamily(e: Pick<TemplateExercise, "exercise" | "variation">): 0 | 1 | 2 | 3 {
  const name = `${e.exercise} ${e.variation ?? ""}`.toLowerCase();
  if (NOT_MAIN.test(name)) return 3;
  if (/squat|knäböj|böj/.test(name)) return 0;
  if (/deadlift|marklyft|\bmark\b/.test(name)) return 1;
  if (/bench|bänk/.test(name)) return 2;
  return 3;
}

function volumeRank(e: TemplateExercise): number {
  return isOneAndHalfRep(e.exercise, e.variation) || e.builder_lift ? 1 : 0;
}

function effort(e: TemplateExercise): number {
  if (e.target_pct != null) return e.target_pct / 10;
  if (e.target_rpe != null) return e.target_rpe;
  if (e.target_rir != null) return 10 - e.target_rir;
  return 0;
}

export function orderSessionExercises(list: TemplateExercise[]): TemplateExercise[] {
  const tops = list.filter((e) => e.notes?.startsWith(TOP_NOTE));
  // Ramp rows travel with their top set instead of being sorted on their own.
  const isRamp = (e: TemplateExercise) => Boolean(e.notes?.startsWith(RAMP_NOTE)) && tops.some((t) => sameLift(t, e));
  const comp = (family: number) => list.some((e) => liftFamily(e) === family && isCompLift(e.exercise, e.variation));
  const deadliftLeads = comp(1) && !comp(0);
  const rank = (f: number) => (deadliftLeads && f < 2 ? 1 - f : f);
  return list
    .filter((e) => !isRamp(e))
    .map((e, i) => ({ e, i, f: liftFamily(e) }))
    .sort((a, b) => {
      if (a.f !== b.f) return rank(a.f) - rank(b.f);
      if (a.f === 3) return a.i - b.i;
      return volumeRank(a.e) - volumeRank(b.e) || a.e.target_reps - b.e.target_reps || effort(b.e) - effort(a.e) || a.i - b.i;
    })
    .flatMap((x) => {
      if (!x.e.notes?.startsWith(TOP_NOTE)) return [x.e];
      const ramp = list.filter((r) => isRamp(r) && sameLift(r, x.e)).sort((a, b) => (a.target_pct ?? 0) - (b.target_pct ?? 0));
      return [...ramp, x.e];
    });
}

export function orderWeeks(weeks: TemplateWeek[]): TemplateWeek[] {
  return weeks.map((w) => ({ ...w, sessions: w.sessions.map((s) => ({ ...s, exercises: orderSessionExercises(s.exercises) })) }));
}
