/**
 * "Fyll i assistans": logs the remaining planned sets of accessory exercises
 * exactly as prescribed. Main lifts and their variants (squat/deadlift/bench
 * families) are never auto-filled, because their real load and RPE drive
 * EAk, push and baselines.
 */
import { liftFamily } from "@/lib/exerciseOrder";
import { isCompLift } from "@/lib/liftIdentity";

export interface FillableExercise {
  id: string;
  exercise: string;
  variation: string | null;
  target_sets: number;
  target_reps: number;
  target_rpe: number | null;
  target_weight_kg: number | null;
  is_technique?: boolean;
  push_main?: boolean;
}

export function isAutoFillable(ex: FillableExercise): boolean {
  if (ex.push_main) return false;
  if (isCompLift(ex.exercise, ex.variation)) return false;
  return liftFamily({ exercise: ex.exercise, ...(ex.variation ? { variation: ex.variation } : {}) }) === 3;
}

export function accessoryFillRows(
  exercises: FillableExercise[],
  loggedSetsFor: (ex: FillableExercise) => number,
  athleteId: string,
  date: string,
) {
  return exercises.filter(isAutoFillable).flatMap((ex) => {
    const done = loggedSetsFor(ex);
    const left = Math.max(0, ex.target_sets - done);
    return Array.from({ length: left }, (_, i) => ({
      athlete_id: athleteId,
      date,
      exercise: ex.exercise,
      variation: ex.variation,
      set_number: done + i + 1,
      reps: Math.max(1, ex.target_reps),
      weight_kg: Number(ex.target_weight_kg ?? 0),
      rpe: ex.target_rpe != null && ex.target_rpe >= 1 ? ex.target_rpe : null,
      is_warmup_reference: false,
      is_technique: ex.is_technique === true,
      planned_exercise_id: ex.id,
      actively_confirmed: false,
    }));
  });
}
