// Load for lifters without endurance work. Every working set scores as
//   seconds under load × (relative intensity)² × lift weight
// — the strength counterpart of duration × intensity² used for endurance.
// Reps and kilos enter as tonnage relative to the athlete's own max (the shared
// RTS table turns reps + RPE into % of 1RM), so lifters of different strength
// compare on the same scale. One point = one squat set of 5 reps at RPE 8.
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { liftFamily } from "./exerciseOrder";
import { isTimedExercise } from "./exerciseNames";
import { pctOf1RMInterp } from "./intensity";
import { isRatedRpe } from "./percentRows";

export type LoadLift = "squat" | "deadlift" | "bench" | "accessory";
export const LOAD_LIFTS: LoadLift[] = ["squat", "bench", "deadlift", "accessory"];

/** Bench and accessories tax the whole body less than squat and deadlift. */
export const LIFT_WEIGHT: Record<LoadLift, number> = { squat: 1, deadlift: 1, bench: 0.75, accessory: 0.5 };
/** Sets without a rated effort (fixed-percent rows) count as RPE 7. */
export const UNRATED_RPE = 7;
/** Holds and carries have no rep max; they count at a moderate fixed intensity. */
export const TIMED_INTENSITY = 0.6;
/** Days without endurance sessions before an athlete counts as a pure lifter. */
export const LIFTER_ONLY_DAYS = 60;
const FAMILY: LoadLift[] = ["squat", "deadlift", "bench", "accessory"];

export interface LoadSet {
  date: string;
  exercise: string;
  variation?: string | null;
  reps: number;
  weight_kg: number;
  rpe?: number | string | null;
  rir?: number | string | null;
}

export function setRpe(rpe: unknown, rir?: unknown): number {
  if (isRatedRpe(rpe)) return Math.min(10, Number(rpe));
  if (rir != null && rir !== "" && Number.isFinite(Number(rir))) return Math.min(10, Math.max(1, 10 - Number(rir)));
  return UNRATED_RPE;
}

/** Share of 1RM (0–1) from reps and RPE; extended below RPE 6 and above 12 reps. */
export function relativeIntensity(reps: number, rpe: number): number {
  let pct = pctOf1RMInterp(rpe, reps);
  if (rpe < 6) pct -= (6 - rpe) * 2.5;
  if (reps > 12) pct -= (reps - 12) * 1.5;
  return Math.max(40, pct) / 100;
}

/** Estimated seconds per rep: 3 s up to RPE 6, half a second more per RPE step, as reps slow near failure. */
export const secondsPerRep = (rpe: number) => 3 + 0.5 * Math.min(4, Math.max(0, rpe - 6));

const REFERENCE = 5 * secondsPerRep(8) * relativeIntensity(5, 8) ** 2;

export interface SetLoad {
  lift: LoadLift;
  points: number;
  tonnageKg: number;
  seconds: number;
  /** 0–1; null for holds and carries. */
  intensity: number | null;
  reps: number;
}

export function setLoad(s: LoadSet): SetLoad {
  const lift = FAMILY[liftFamily({ exercise: s.exercise, ...(s.variation ? { variation: s.variation } : {}) })] ?? "accessory";
  const reps = Math.max(0, Number(s.reps) || 0);
  const kg = Math.max(0, Number(s.weight_kg) || 0);
  if (isTimedExercise(s.exercise)) {
    return { lift: "accessory", points: (reps * TIMED_INTENSITY ** 2 * LIFT_WEIGHT.accessory) / REFERENCE, tonnageKg: 0, seconds: reps, intensity: null, reps: 0 };
  }
  const rpe = setRpe(s.rpe, s.rir);
  const intensity = relativeIntensity(reps, rpe);
  const seconds = reps * secondsPerRep(rpe);
  return { lift, points: (seconds * intensity ** 2 * LIFT_WEIGHT[lift]) / REFERENCE, tonnageKg: reps * kg, seconds, intensity, reps };
}

export interface LiftLoads {
  squat: number; deadlift: number; bench: number; accessory: number; total: number;
  tonnageKg: number;
  minutes: number;
  /** Rep-weighted % of 1RM in squat, bench and deadlift; null without such sets. */
  intensityPct: number | null;
}
const iso = (d: Date) => format(d, "yyyy-MM-dd");
const round1 = (n: number) => Math.round(n * 10) / 10;

function sumBetween(sets: LoadSet[], from: string, to: string, divisor = 1): LiftLoads {
  const out: LiftLoads = { squat: 0, deadlift: 0, bench: 0, accessory: 0, total: 0, tonnageKg: 0, minutes: 0, intensityPct: null };
  let mainReps = 0, mainIntensity = 0;
  for (const s of sets) {
    if (s.date < from || s.date > to) continue;
    const l = setLoad(s);
    out[l.lift] += l.points / divisor;
    out.total += l.points / divisor;
    out.tonnageKg += l.tonnageKg / divisor;
    out.minutes += l.seconds / 60 / divisor;
    if (l.lift !== "accessory" && l.intensity != null) { mainReps += l.reps; mainIntensity += l.reps * l.intensity; }
  }
  if (mainReps > 0) out.intensityPct = (mainIntensity / mainReps) * 100;
  return out;
}

export interface WeekLoad { weekStart: string; squat: number; deadlift: number; bench: number; accessory: number; total: number }

/** Monday weeks, oldest first, ending with the week of `anchor`. */
export function weeklyLifterLoad(sets: LoadSet[], weeks = 8, anchor: Date = new Date()): WeekLoad[] {
  const monday = startOfWeek(anchor, { weekStartsOn: 1 });
  const out: WeekLoad[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(monday, -i * 7);
    const sum = sumBetween(sets, iso(start), iso(addDays(start, 6)));
    out.push({ weekStart: iso(start), squat: round1(sum.squat), deadlift: round1(sum.deadlift), bench: round1(sum.bench), accessory: round1(sum.accessory), total: round1(sum.total) });
  }
  return out;
}

export type LoadZone = "insufficient" | "low" | "normal" | "high" | "veryHigh";
export interface LifterLoadStatus {
  /** Last seven days. */
  recent: LiftLoads;
  /** Average week over the 28 days before those seven. */
  usual: LiftLoads;
  ratio: number | null;
  zone: LoadZone;
}

export function zoneForRatio(ratio: number | null): LoadZone {
  if (ratio == null) return "insufficient";
  if (ratio < 0.7) return "low";
  if (ratio <= 1.2) return "normal";
  if (ratio <= 1.5) return "high";
  return "veryHigh";
}

/**
 * Last seven days against the athlete's own usual week. The comparison weeks
 * exclude the last seven days, so a hard week is not hidden inside its own
 * reference. Fewer than five points per usual week is too little to compare.
 */
export function lifterLoadStatus(sets: LoadSet[], anchor: Date = new Date()): LifterLoadStatus {
  const recent = sumBetween(sets, iso(addDays(anchor, -6)), iso(anchor));
  const usual = sumBetween(sets, iso(addDays(anchor, -34)), iso(addDays(anchor, -7)), 4);
  const ratio = usual.total >= 5 ? recent.total / usual.total : null;
  return { recent, usual, ratio, zone: zoneForRatio(ratio) };
}

/** True when no completed endurance session falls inside the lifter-only window. */
export function isLifterOnly(endurance: { date: string; status: string }[], anchor: Date = new Date()): boolean {
  const from = iso(addDays(anchor, -LIFTER_ONLY_DAYS));
  return !endurance.some((s) => s.status === "completed" && s.date >= from);
}

export const weekLabel = (weekStart: string) => format(parseISO(weekStart), "d/M");
