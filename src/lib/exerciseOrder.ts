/**
 * Order of exercises inside a session: the most taxing work first.
 * Squat family → deadlift family → bench family → everything else (kept in
 * template order). Within one family the heavy row (fewer reps, higher RPE)
 * comes before volume rows (1.5 reps, byggövning, more reps).
 */
import type { TemplateExercise, TemplateWeek } from "@/lib/strengthTemplates";
import { isOneAndHalfRep } from "@/lib/exerciseVariants";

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
  return list
    .map((e, i) => ({ e, i, f: liftFamily(e) }))
    .sort((a, b) => {
      if (a.f !== b.f) return a.f - b.f;
      if (a.f === 3) return a.i - b.i;
      return volumeRank(a.e) - volumeRank(b.e) || a.e.target_reps - b.e.target_reps || effort(b.e) - effort(a.e) || a.i - b.i;
    })
    .map((x) => x.e);
}

export function orderWeeks(weeks: TemplateWeek[]): TemplateWeek[] {
  return weeks.map((w) => ({ ...w, sessions: w.sessions.map((s) => ({ ...s, exercises: orderSessionExercises(s.exercises) })) }));
}
