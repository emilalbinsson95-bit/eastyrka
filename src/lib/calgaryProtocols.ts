import { dailyE1RM } from "./eakoefficient";

export const CALGARY_DROP_PROTOCOL = "calgary-drop";
export const CALGARY_E1RM_PROTOCOL = "calgary-e1rm";
export const CALGARY_DROP_RULES = "calgary-drop-1.0";
const CALGARY_E1RM_RULE = /^calgary-e1rm-1\.0-w([1-4])$/;

/** Calgary weeks 12–15, adapted without changing the template's set count. */
export const CALGARY_E1RM_WAVE = [
  { topReps: 3, backoffReps: 5, backoffPct: 65 },
  { topReps: 2, backoffReps: 5, backoffPct: 68 },
  { topReps: 1, backoffReps: 4, backoffPct: 72 },
  { topReps: 1, backoffReps: 3, backoffPct: 76 },
] as const;

export const isCalgarySetProtocol = (value: string | null | undefined): value is typeof CALGARY_DROP_PROTOCOL | typeof CALGARY_E1RM_PROTOCOL =>
  value === CALGARY_DROP_PROTOCOL || value === CALGARY_E1RM_PROTOCOL;
export const isCalgaryE1rmRules = (value: string | null | undefined) =>
  value != null && CALGARY_E1RM_RULE.test(value);
export const isCalgaryRules = (value: string | null | undefined) =>
  value === CALGARY_DROP_RULES || isCalgaryE1rmRules(value);

export function calgaryWave(workingWeek: number) {
  const index = (Math.max(1, Math.floor(workingWeek)) - 1) % CALGARY_E1RM_WAVE.length;
  return CALGARY_E1RM_WAVE[index] ?? CALGARY_E1RM_WAVE[0];
}

export function calgaryE1rmRules(workingWeek: number): string {
  const index = (Math.max(1, Math.floor(workingWeek)) - 1) % CALGARY_E1RM_WAVE.length;
  return `calgary-e1rm-1.0-w${index + 1}`;
}

interface CalgaryExercise {
  target_reps: number;
  target_weight_kg?: number | null;
  rules_version?: string | null;
}
export interface CalgaryTopSet {
  set_number: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  is_warmup_reference?: boolean;
  is_technique?: boolean;
}
export interface CalgarySetTarget {
  reps: number;
  weight: number | null;
  label: string;
}

const roundWeight = (weight: number, step: number) => Math.round(weight / step) * step;
const fmt = (value: number) => String(value).replace(".", ",");

const isWorkSet = (log: CalgaryTopSet) => !log.is_warmup_reference && !log.is_technique;
export const calgaryCompletedSets = (logs: CalgaryTopSet[]) => logs.filter(isWorkSet).length;

/** The actual first work set drives every later set; warmups never do. */
export function calgaryTopSet(logs: CalgaryTopSet[]): CalgaryTopSet | null {
  return [...logs].filter((log) => log.set_number === 1 && isWorkSet(log))
    .sort((a, b) => a.set_number - b.set_number)[0] ?? null;
}

/** Next-set prescription for the two coach-selected Calgary protocols. */
export function calgarySetTarget(
  exercise: CalgaryExercise,
  logs: CalgaryTopSet[],
  setNumber: number,
  roundingKg = 2.5,
): CalgarySetTarget | null {
  const rules = exercise.rules_version;
  if (!isCalgaryRules(rules) || setNumber <= 1) return null;
  const top = calgaryTopSet(logs);
  const step = roundingKg > 0 ? roundingKg : 2.5;
  if (rules === CALGARY_DROP_RULES) {
    const topWeight = top && top.weight_kg > 0 ? Number(top.weight_kg) : Number(exercise.target_weight_kg ?? 0);
    return {
      reps: exercise.target_reps,
      weight: topWeight > 0 ? roundWeight(topWeight * 0.95, step) : null,
      label: "5 % lastdrop från toppsetet",
    };
  }
  const match = rules?.match(CALGARY_E1RM_RULE);
  const week = Number(match?.[1] ?? 1);
  const wave = calgaryWave(week);
  const topRpe = top?.rpe;
  const e1rm = top && topRpe != null && topRpe > 0 && top.weight_kg > 0 ? dailyE1RM({ ...top, rpe: topRpe }) : 0;
  return {
    reps: wave.backoffReps,
    weight: e1rm > 0 ? roundWeight((e1rm * wave.backoffPct) / 100, step) : null,
    label: `${fmt(wave.backoffPct)} % av dagens E1RM`,
  };
}
