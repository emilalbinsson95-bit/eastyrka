import type { BuilderLogSet, BuilderTarget } from "./builderExercises";

/** Hold/carry exercises: double progression in seconds. Reps column = seconds. */
export const TIMED_SECONDS_STEP = 5;
export const TIMED_DEFAULT_STEP_KG = 5;

export function timedRange(targetSec: number, maxSec: number | null | undefined): { min: number; max: number } {
  const min = Math.max(5, targetSec);
  return { min, max: maxSec != null && maxSec > min ? maxSec : min + 15 };
}

const kg = (n: number) => String(n).replace(".", ",");

/** Same weight until every set reaches the top of the range, then +step kg and back to the bottom. */
export function timedTarget(prev: BuilderLogSet[], minSec: number, maxSec: number, stepKg: number, plannedSets: number): BuilderTarget {
  const sets = prev.filter((s) => s.reps > 0);
  if (!sets.length) return { kind: "none", text: `Välj en vikt du kan hålla i ${Math.round((minSec + maxSec) / 2)} sekunder med lite marginal.` };
  const weight = Math.max(...sets.map((s) => s.weight_kg));
  const atWeight = sets.filter((s) => s.weight_kg === weight);
  const step = stepKg > 0 ? stepKg : TIMED_DEFAULT_STEP_KG;
  if (atWeight.length >= plannedSets && atWeight.every((s) => s.reps >= maxSec)) {
    if (weight <= 0) return { kind: "add-weight", weightKg: step, repsPerSet: minSec, text: `Lägg på ${kg(step)} kg och håll minst ${minSec} sek per set.` };
    const next = weight + step;
    return { kind: "add-weight", weightKg: next, repsPerSet: minSec, text: `${kg(next)} kg × minst ${minSec} sek per set.` };
  }
  const done = atWeight.reduce((a, s) => a + s.reps, 0);
  const total = Math.min(plannedSets * maxSec, done + TIMED_SECONDS_STEP * plannedSets);
  const per = Math.ceil(total / plannedSets);
  const where = weight > 0 ? ` på ${kg(weight)} kg` : "";
  return { kind: "add-reps", weightKg: weight, totalReps: total, text: `${total} sek totalt${where} (ca ${per} sek per set).` };
}

export function lastTimedText(sets: BuilderLogSet[]): string {
  if (!sets.length) return "";
  const total = sets.reduce((a, s) => a + s.reps, 0);
  const w = sets[0]!.weight_kg;
  const same = sets.every((s) => s.weight_kg === w);
  return same
    ? `${w > 0 ? `${kg(w)} kg × ` : ""}${sets.map((s) => s.reps).join(", ")} sek (${total} sek)`
    : `${sets.map((s) => `${kg(s.weight_kg)} kg × ${s.reps} sek`).join(", ")} (${total} sek)`;
}

export interface TimedWeek { week: string; sets: number; seconds: number; kgSeconds: number }
/** Weekly time under load for hold/carry sets: seconds and weight × seconds. */
export function timedWeeklyVolume(rows: { date: string; reps: number; weight_kg: number }[], weekOf: (d: string) => string): TimedWeek[] {
  const m = new Map<string, TimedWeek>();
  for (const r of rows) {
    if (!(r.reps > 0)) continue;
    const k = weekOf(r.date);
    const w = m.get(k) ?? { week: k, sets: 0, seconds: 0, kgSeconds: 0 };
    w.sets++; w.seconds += r.reps; w.kgSeconds += r.reps * Math.max(0, r.weight_kg);
    m.set(k, w);
  }
  return [...m.values()].sort((a, b) => a.week.localeCompare(b.week));
}
