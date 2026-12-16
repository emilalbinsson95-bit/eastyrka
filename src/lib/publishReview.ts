import { isCompLift, type CompLift } from "@/lib/liftIdentity";
import { LIFTS, metricLiftKey } from "@/lib/liftMetrics";

/**
 * How the previous week's competition lifts went against plan, and a
 * coach-chosen weight reduction for the week about to be published.
 * Only informs: nothing is lowered unless the coach picks a step.
 */
export interface ReviewPlanRow {
  id: string;
  exercise: string;
  variation?: string | null;
  target_sets: number;
  target_reps: number;
  target_rpe?: number | null;
  target_rir?: number | null;
  target_pct?: number | null;
  target_weight_kg?: number | null;
  is_technique?: boolean | null;
  builder_lift?: string | null;
  push_main?: boolean | null;
  push_lift?: string | null;
}
export interface ReviewLogRow {
  planned_exercise_id: string | null;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  rir?: number | null;
  is_warmup_reference?: boolean | null;
  is_technique?: boolean | null;
}

export type Verdict = "notLogged" | "easy" | "onTarget" | "slightlyHeavy" | "heavy";
export interface LiftOutcome {
  lift: CompLift;
  plannedSets: number;
  plannedReps: number;
  plannedRpe: number;
  plannedKg: number | null;
  loggedSets: number;
  loggedKg: number | null;
  /** Mean logged RPE over rated sets. */
  loggedRpe: number | null;
  /** loggedRpe − plannedRpe. */
  rpeDiff: number | null;
  missedReps: boolean;
  verdict: Verdict;
}

export const REDUCTION_STEPS = [0, 2.5, 5, 7.5] as const;
/** RPE this far over target counts as slightly heavy / heavy. */
export const SLIGHTLY_HEAVY_RPE = 0.5;
export const HEAVY_RPE = 1;

const targetRpe = (r: ReviewPlanRow) => (r.target_rpe != null ? Number(r.target_rpe) : r.target_rir != null ? 10 - Number(r.target_rir) : null);
const loggedRpe = (l: ReviewLogRow) => (l.rpe != null && Number(l.rpe) > 0 ? Number(l.rpe) : l.rir != null ? 10 - Number(l.rir) : null);

/** One outcome per competition lift planned with RPE in the previous week (heaviest row). */
export function liftOutcomes(previous: ReviewPlanRow[], logs: ReviewLogRow[]): LiftOutcome[] {
  const out: LiftOutcome[] = [];
  for (const lift of LIFTS) {
    const rows = previous.filter((r) => !r.is_technique && !r.builder_lift && isCompLift(r.exercise, r.variation) && metricLiftKey(r.exercise, r.variation) === lift && targetRpe(r) != null);
    if (!rows.length) continue;
    const row = [...rows].sort((a, b) => (Number(b.target_weight_kg) || 0) - (Number(a.target_weight_kg) || 0) || (targetRpe(b) ?? 0) - (targetRpe(a) ?? 0))[0]!;
    const plannedRpe = targetRpe(row)!;
    const sets = logs.filter((l) => l.planned_exercise_id === row.id && !l.is_warmup_reference && !l.is_technique && l.reps > 0);
    const rated = sets.map(loggedRpe).filter((n): n is number => n != null);
    const mean = rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
    const rpeDiff = mean != null ? Math.round((mean - plannedRpe) * 10) / 10 : null;
    const missedReps = sets.some((l) => l.reps < row.target_reps);
    const loggedKg = sets.length ? Math.max(...sets.map((l) => Number(l.weight_kg) || 0)) : null;
    // More weight than planned explains a slightly higher RPE; it does not mean the plan is too heavy.
    const liftedMore = loggedKg != null && Number(row.target_weight_kg) > 0 && loggedKg > Number(row.target_weight_kg) * 1.02;
    const verdict: Verdict = !sets.length ? "notLogged"
      : missedReps || (rpeDiff != null && rpeDiff >= HEAVY_RPE) ? "heavy"
      : rpeDiff != null && rpeDiff >= SLIGHTLY_HEAVY_RPE && !liftedMore ? "slightlyHeavy"
      : rpeDiff != null && rpeDiff <= -HEAVY_RPE ? "easy" : "onTarget";
    out.push({
      lift, plannedSets: row.target_sets, plannedReps: row.target_reps, plannedRpe,
      plannedKg: Number(row.target_weight_kg) > 0 ? Number(row.target_weight_kg) : null,
      loggedSets: sets.length, loggedKg,
      loggedRpe: mean != null ? Math.round(mean * 10) / 10 : null, rpeDiff, missedReps, verdict,
    });
  }
  return out;
}

/** Rows a reduction may touch: the lift's barbell rows with a suggested kg, never %, push or builder rows. */
export function reducibleRows(week: ReviewPlanRow[], lift: CompLift): ReviewPlanRow[] {
  return week.filter((r) => metricLiftKey(r.exercise, r.variation) === lift && Number(r.target_weight_kg) > 0 && r.target_pct == null && !r.push_main && !r.push_lift && !r.builder_lift);
}

export function loweredWeight(kg: number, pct: number, step = 2.5): number {
  return Math.max(step, Math.round((kg * (1 - pct / 100)) / step) * step);
}

/** New weights for the lift's rows; rows whose rounded weight does not change are left out. */
export function reductionPatches(week: ReviewPlanRow[], lift: CompLift, pct: number, step = 2.5): Array<{ id: string; from: number; to: number }> {
  if (!(pct > 0)) return [];
  return reducibleRows(week, lift)
    .map((r) => ({ id: r.id, from: Number(r.target_weight_kg), to: loweredWeight(Number(r.target_weight_kg), pct, step) }))
    .filter((p) => p.to < p.from);
}

/** Heaviest suggested weight for the lift this week. */
export function topWeight(week: ReviewPlanRow[], lift: CompLift): number | null {
  const kgs = reducibleRows(week, lift).map((r) => Number(r.target_weight_kg));
  return kgs.length ? Math.max(...kgs) : null;
}
