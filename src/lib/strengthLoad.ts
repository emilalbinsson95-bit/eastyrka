// Load for lifters without endurance work: every working set scores by how
// hard it was and which lift it loaded, so a week reads in "hard sets"
// (one point = one set at RPE 8 in squat or deadlift) instead of minutes.
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { liftFamily } from "./exerciseOrder";
import { isRatedRpe } from "./percentRows";

export type LoadLift = "squat" | "deadlift" | "bench" | "accessory";
export const LOAD_LIFTS: LoadLift[] = ["squat", "bench", "deadlift", "accessory"];

/** Bench and accessories tax the whole body less than squat and deadlift. */
export const LIFT_WEIGHT: Record<LoadLift, number> = { squat: 1, deadlift: 1, bench: 0.75, accessory: 0.5 };
/** Sets without a rated effort (fixed-percent rows) count as RPE 7. */
export const UNRATED_EFFORT = 0.75;
/** Days without endurance sessions before an athlete counts as a pure lifter. */
export const LIFTER_ONLY_DAYS = 60;
const FAMILY: LoadLift[] = ["squat", "deadlift", "bench", "accessory"];

export interface LoadSet {
  date: string;
  exercise: string;
  variation?: string | null;
  rpe?: number | string | null;
  rir?: number | string | null;
}

/** RPE 8 = 1, half a point per RPE step of two; never below 0.25 or above 1.5. */
export function setEffort(rpe: unknown, rir?: unknown): number {
  const rated = isRatedRpe(rpe) ? Number(rpe) : rir != null && rir !== "" && Number.isFinite(Number(rir)) ? 10 - Number(rir) : null;
  if (rated == null) return UNRATED_EFFORT;
  return Math.min(1.5, Math.max(0.25, (rated - 4) / 4));
}

export function loadLift(s: Pick<LoadSet, "exercise" | "variation">): LoadLift {
  return FAMILY[liftFamily({ exercise: s.exercise, ...(s.variation ? { variation: s.variation } : {}) })] ?? "accessory";
}

export function setLoad(s: LoadSet): { lift: LoadLift; points: number } {
  const lift = loadLift(s);
  return { lift, points: setEffort(s.rpe, s.rir) * LIFT_WEIGHT[lift] };
}

export type LiftLoads = Record<LoadLift, number> & { total: number };
const empty = (): LiftLoads => ({ squat: 0, deadlift: 0, bench: 0, accessory: 0, total: 0 });
const iso = (d: Date) => format(d, "yyyy-MM-dd");
const round1 = (n: number) => Math.round(n * 10) / 10;

function sumBetween(sets: LoadSet[], from: string, to: string): LiftLoads {
  const out = empty();
  for (const s of sets) {
    if (s.date < from || s.date > to) continue;
    const { lift, points } = setLoad(s);
    out[lift] += points;
    out.total += points;
  }
  return out;
}

export interface WeekLoad extends LiftLoads { weekStart: string }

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
  const prior = sumBetween(sets, iso(addDays(anchor, -34)), iso(addDays(anchor, -7)));
  const usual = empty();
  for (const k of [...LOAD_LIFTS, "total"] as const) usual[k] = prior[k] / 4;
  const ratio = usual.total >= 5 ? recent.total / usual.total : null;
  return { recent, usual, ratio, zone: zoneForRatio(ratio) };
}

/** True when no completed endurance session falls inside the lifter-only window. */
export function isLifterOnly(endurance: { date: string; status: string }[], anchor: Date = new Date()): boolean {
  const from = iso(addDays(anchor, -LIFTER_ONLY_DAYS));
  return !endurance.some((s) => s.status === "completed" && s.date >= from);
}

export const weekLabel = (weekStart: string) => format(parseISO(weekStart), "d/M");
