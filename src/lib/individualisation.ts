import { isOneAndHalfRep, oneAndHalfParent, ONE_AND_HALF_LOAD_FACTOR, resolveVariantExercise, setVolumeWeight } from "@/lib/exerciseVariants";
import { baselineExerciseKey } from "@/lib/eakoefficient";
import { liftFamily } from "@/lib/exerciseOrder";
// Individualisation engine for auto-generated strength plans.
//
// Takes an athlete's recent history (training logs, readiness surveys, 1RM
// baselines, sick/injured periods) and a template's generated weeks, and
// proposes concrete, explainable adjustments the coach can accept or reject
// one by one before the plan is written to the database.
//
// Everything here is pure — no Supabase, no React — so it is unit-testable.

import { differenceInCalendarDays, parseISO } from "date-fns";
import {
  volumeCategory,
  type TemplateExercise,
  type TemplateWeek,
  type VolumeCategory,
} from "@/lib/strengthTemplates";
import { prescribedWeightKg } from "@/lib/intensity";
import { DEFAULT_STRENGTH_VOLUME, volumeFactorForCategory, type StrengthVolumeProfile } from "@/lib/strengthVolumeProfile";

// ---------- inputs ----------

export interface HistLog {
  date: string; // yyyy-MM-dd
  exercise: string;
  variation: string | null;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  set_number?: number;
  is_warmup_reference?: boolean;
  is_technique?:boolean;
}

export interface HistReadiness {
  date: string;
  fatigue: number | null; // 1-10, high = bad
  work_stress: number | null; // 1-10, high = bad
  life_stress: number | null; // 1-10, high = bad
  daily_form: number | null; // 1-10, high = good
  sleep_hours: number | null;
}

export interface HistBaseline {
  exercise: string;
  one_rm_kg: number;
}

export interface HistUnavailability {
  start_date: string;
  end_date: string;
  reason: string;
}

export interface HistoryInputs {
  today: string; // yyyy-MM-dd
  logs: HistLog[];
  readiness: HistReadiness[];
  baselines: HistBaseline[];
  unavailability: HistUnavailability[];
  deloadWeekStarts?: string[];
}

// ---------- adjustments ----------

export type AdjustmentKind =
  | "global-volume"
  | "category-volume"
  | "ramp-in"
  | "loads";

export interface Adjustment {
  id: string;
  kind: AdjustmentKind;
  title: string;
  reason: string;
  /** Short delta summary shown next to the title, e.g. "−15% volym". */
  effect: string;
  /** Volume multiplier, for global/category/ramp kinds. */
  multiplier?: number;
  category?: VolumeCategory;
  /** For ramp-in: number of leading weeks that are eased in. */
  rampWeeks?: number;
  /** For loads: exercise → suggested working weight per (reps, rpe). */
  severity: "info" | "warn" | "boost";
  defaultOn: boolean;
}

const CAT_LABEL: Record<VolumeCategory, string> = {
  squat: "Squat",
  hinge: "Deadlift / hinge",
  "horizontal-press": "Bench / horizontal press",
  "vertical-press": "Overhead press",
  "horizontal-pull": "Rows",
  "vertical-pull": "Pulldowns / chins",
  quads: "Quads",
  hamstrings: "Hamstrings / glutes",
  delts: "Delts",
  chest: "Chest",
  triceps: "Triceps",
  biceps: "Biceps",
  calves: "Calves",
  core: "Core",
};

export function categoryLabel(c: VolumeCategory): string {
  return CAT_LABEL[c] ?? c;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const pct = (m: number) => `${m >= 1 ? "+" : "−"}${Math.round(Math.abs(m - 1) * 100)}%`;

function daysAgo(today: string, date: string): number {
  return differenceInCalendarDays(parseISO(today), parseISO(date));
}

// ---------- history summaries ----------

export interface HistorySummary {
  logDays: number;
  weeksCovered: number;
  weeklySetsByCategory: Map<VolumeCategory, number>;
  avgFatigue: number | null;
  avgStress: number | null;
  avgForm: number | null;
  readinessCount: number;
  daysSinceLastLog: number | null;
  offDaysLast28: number;
  lastOffReason: string | null;
}

const LOOKBACK_DAYS = 28;

export function summarizeHistory(h: HistoryInputs): HistorySummary {
  const recent = h.logs.filter((l) => {
    const d = daysAgo(h.today, l.date);
    return !l.is_warmup_reference && !l.is_technique && d >= 0 && d < 92;
  });
  const windows = Array.from({ length: 13 }, (_, i) => i).filter(i => {
    const rows = recent.filter(l => Math.floor(daysAgo(h.today, l.date) / 7) === i);
    return rows.length > 0 && !(h.deloadWeekStarts ?? []).some(start => rows.some(l => {
      const offset = differenceInCalendarDays(parseISO(l.date), parseISO(start));
      return offset >= 0 && offset < 7;
    }));
  }).slice(0, 3);
  const workLogs = recent.filter(l => windows.includes(Math.floor(daysAgo(h.today, l.date) / 7)));

  const dates = new Set(recent.map((l) => l.date));
  const spanDays = recent.length
    ? clamp(
        Math.max(...recent.map((l) => daysAgo(h.today, l.date))) + 1,
        7,
        LOOKBACK_DAYS,
      )
    : 0;
  const weeksCovered = windows.length;

  const setsByCat = new Map<VolumeCategory, number>();
  for (const l of workLogs) {
    const cat = volumeCategory({ exercise: l.exercise, variation: l.variation ?? undefined });
    setsByCat.set(cat, (setsByCat.get(cat) ?? 0) + 1);
  }
  const weeklySetsByCategory = new Map<VolumeCategory, number>();
  if (weeksCovered > 0) {
    for (const [c, n] of setsByCat) weeklySetsByCategory.set(c, n / weeksCovered);
  }

  const rec14 = h.readiness.filter((r) => {
    const d = daysAgo(h.today, r.date);
    return d >= 0 && d < 14;
  });
  const avg = (vals: Array<number | null>) => {
    const nums = vals.filter((v): v is number => typeof v === "number");
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  };
  const avgFatigue = avg(rec14.map((r) => r.fatigue));
  const stressVals: Array<number | null> = [];
  for (const r of rec14) {
    const s = avg([r.work_stress, r.life_stress]);
    stressVals.push(s);
  }
  const avgStress = avg(stressVals);
  const avgForm = avg(rec14.map((r) => r.daily_form));

  const allLogDates = h.logs.map((l) => daysAgo(h.today, l.date)).filter((d) => d >= 0);
  const daysSinceLastLog = allLogDates.length ? Math.min(...allLogDates) : null;

  // Days marked sick/injured/other overlapping the last 28 days.
  let offDaysLast28 = 0;
  let lastOffReason: string | null = null;
  let lastOffEndAgo = Infinity;
  for (const u of h.unavailability) {
    const startAgo = daysAgo(h.today, u.start_date); // larger = further back
    const endAgo = daysAgo(h.today, u.end_date);
    const from = Math.min(startAgo, LOOKBACK_DAYS - 1); // window start (older bound)
    const to = Math.max(endAgo, 0); // window end (newer bound)
    const overlap = Math.max(0, from - to + 1);
    if (overlap > 0) {
      offDaysLast28 += overlap;
      if (endAgo < lastOffEndAgo) {
        lastOffEndAgo = endAgo;
        lastOffReason = u.reason;
      }
    }
  }

  return {
    logDays: dates.size,
    weeksCovered,
    weeklySetsByCategory,
    avgFatigue,
    avgStress,
    avgForm,
    readinessCount: rec14.length,
    daysSinceLastLog,
    offDaysLast28,
    lastOffReason,
  };
}

/** Weekly sets per category prescribed by the template (avg over non-deload weeks). */
export function templateWeeklySets(weeks: TemplateWeek[]): Map<VolumeCategory, number> {
  const working = weeks.filter((w) => w.kind !== "deload" && w.kind !== "taper");
  const src = working.length ? working : weeks;
  const total = new Map<VolumeCategory, number>();
  for (const w of src) {
    for (const s of w.sessions) {
      for (const e of s.exercises) {
        const c = volumeCategory(e);
        total.set(c, (total.get(c) ?? 0) + e.target_sets * setVolumeWeight(e));
      }
    }
  }
  const out = new Map<VolumeCategory, number>();
  for (const [c, n] of total) out.set(c, n / src.length);
  return out;
}

// ---------- suggestion engine ----------

export const MIN_LOG_DAYS = 6;

/** Continuous history target; any residual >30% increase requires a coach warning. */
export function historyVolumeFactor(template: number, history: number): { factor: number; warning: boolean } {
  if (template <= 0 || history <= 0) return { factor: 1, warning: false };
  const target = clamp(template, history * 0.85, history * 1.3);
  const factor = clamp(target / template, 0.6, 1.35);
  return { factor, warning: template * factor > history * 1.3 + 1e-9 };
}

export function personalReadinessFactor(rows: HistReadiness[], today: string): number {
  const history = rows.filter(r => { const d = daysAgo(today, r.date); return d >= 7 && d < 63; });
  const weeks = new Set(history.map(r => Math.floor(daysAgo(today, r.date) / 7)));
  const median = (values: Array<number | null>, fallback: number) => {
    const xs = values.filter((v): v is number => v != null && Number.isFinite(v)).sort((a,b) => a-b);
    const m = Math.floor(xs.length / 2);
    return xs.length ? xs.length % 2 ? xs[m] : (xs[m-1] + xs[m])/2 : fallback;
  };
  const current = rows.filter(r => { const d = daysAgo(today, r.date); return d >= 0 && d < 7; });
  if (!current.length) return 1;
  const reference = weeks.size >= 4 ? history : [];
  const fatigue = median(current.map(r=>r.fatigue),5) - median(reference.map(r=>r.fatigue),5);
  const stress = median(current.map(r=>r.work_stress),5) - median(reference.map(r=>r.work_stress),5);
  const life = median(current.map(r=>r.life_stress),5) - median(reference.map(r=>r.life_stress),5);
  const form = median(reference.map(r=>r.daily_form),6) - median(current.map(r=>r.daily_form),6);
  return clamp(Number((1 - fatigue*.05 - (stress+life)*.015 - form*.04).toFixed(2)),.75,1.12);
}

export interface SuggestionResult {
  summary: HistorySummary;
  adjustments: Adjustment[];
  /** True when history is too thin — caller falls back to plain template. */
  insufficientData: boolean;
}

export function buildAdjustments(
  weeks: TemplateWeek[],
  h: HistoryInputs,
): SuggestionResult {
  const summary = summarizeHistory(h);
  const adjustments: Adjustment[] = [];
  const insufficientData = summary.logDays < MIN_LOG_DAYS && summary.readinessCount < 4;

  // 1. Readiness / fatigue → global volume
  let readinessMult = 1;
  if (summary.readinessCount >= 4) {
    const fatigue = summary.avgFatigue ?? 5;
    const stress = summary.avgStress ?? 5;
    const form = summary.avgForm ?? 6;
    const mult = personalReadinessFactor(h.readiness, h.today);
    if (Math.abs(mult - 1) >= 0.04) {
      readinessMult = mult;
      const down = mult < 1;
      adjustments.push({
        id: "readiness",
        kind: "global-volume",
        multiplier: mult,
        title: down ? "Reduce total volume (fatigue)" : "Increase total volume (fresh)",
        effect: `${pct(mult)} sets, first week only`,
        reason: `Last 14 days: fatigue ${fatigue.toFixed(1)}/10, stress ${stress.toFixed(1)}/10, daily form ${form.toFixed(1)}/10 across ${summary.readinessCount} check-ins.`,
        severity: down ? "warn" : "boost",
        defaultOn: true,
      });
    }
  }

  // 2. Past volume per category → per-category set scaling
  if (summary.logDays >= MIN_LOG_DAYS) {
    const tpl = templateWeeklySets(weeks);
    for (const [cat, tplSets] of tpl) {
      if (tplSets < 2) continue;
      const actual = summary.weeklySetsByCategory.get(cat) ?? 0;
      if (actual < 1) continue; // never trained → keep template intent
      const result = historyVolumeFactor(tplSets, actual);
      if (result.factor < 1) {
        // Template jumps far above what they've been doing → cap the jump at +30%.
        const mult = result.factor;
        adjustments.push({
          id: `cat-down-${cat}`,
          kind: "category-volume",
          category: cat,
          multiplier: mult,
          title: `Ease in ${categoryLabel(cat)}`,
          effect: `${pct(mult)} sets (${tplSets.toFixed(0)} → ${(tplSets * mult).toFixed(0)}/week)`,
          reason: `Tre senaste arbetsveckorna: ~${actual.toFixed(0)} set/vecka; mallen ${tplSets.toFixed(0)}.${result.warning ? " Varning: faktorgolvet gör att ökningen överstiger 30 %." : " Högst 30 % ökning före slutvakter."}`,
          severity: "warn",
          defaultOn: true,
        });
      } else if (result.factor > 1) {
        // Never add volume on top of a fatigue signal — the readiness cut wins.
        if (readinessMult < 1) continue;
        const mult = result.factor;
        adjustments.push({
          id: `cat-up-${cat}`,
          kind: "category-volume",
          category: cat,
          multiplier: mult,
          title: `Raise ${categoryLabel(cat)} volume`,
          effect: `${pct(mult)} sets (${tplSets.toFixed(0)} → ${(tplSets * mult).toFixed(0)}/week)`,
          reason: `Already handling ~${actual.toFixed(0)} sets/week — the template would be a step back.`,
          severity: "boost",
          defaultOn: true,
        });
      }
    }
  }


  // 3. Time off / long gap → ramp-in on the first weeks
  const gap = summary.daysSinceLastLog;
  const bigGap = gap != null && gap >= 21;
  if (summary.offDaysLast28 >= 4 || bigGap) {
    const severityDays = Math.max(summary.offDaysLast28, bigGap ? (gap ?? 0) : 0);
    const rampWeeks = severityDays >= 14 ? 2 : 1;
    const mult = severityDays >= 14 ? 0.7 : 0.8;
    adjustments.push({
      id: "ramp-in",
      kind: "ramp-in",
      multiplier: mult,
      rampWeeks,
      title: `Ramp-in first ${rampWeeks} week${rampWeeks > 1 ? "s" : ""}`,
      effect: `${pct(mult)} sets & −1 RPE in week 1${rampWeeks > 1 ? "–2" : ""}`,
      reason: summary.offDaysLast28
        ? `${summary.offDaysLast28} day(s) marked ${summary.lastOffReason ?? "unavailable"} in the last 4 weeks${bigGap ? ` and ${gap} days since the last logged set` : ""}.`
        : `${gap} days since the last logged set.`,
      severity: "warn",
      defaultOn: true,
    });
  }

  // 4. Baselines → prescribed working weights
  if (h.baselines.length > 0) {
    const covered = countLoadableExercises(weeks, h.baselines);
    if (covered.matched > 0) {
      adjustments.push({
        id: "loads",
        kind: "loads",
        title: "Prescribe working weights from 1RM",
        effect: `${covered.matched} of ${covered.total} exercises get a target kg`,
        reason: `Using baselines: ${h.baselines
          .slice(0, 4)
          .map((b) => `${b.exercise} ${b.one_rm_kg}kg`)
          .join(", ")}${h.baselines.length > 4 ? "…" : ""} × the RPE/rep table.`,
        severity: "info",
        defaultOn: true,
      });
    }
  }

  return { summary, adjustments, insufficientData };
}

// ---------- baseline matching ----------

function normName(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Explicit alias map from a template exercise name to the baseline name it
 * should use. Only consulted when no exact (normalized) match exists — a
 * variation like "Deficit deadlift" must never inherit the deadlift baseline.
 */
const BASELINE_ALIAS: Record<string, string> = {
  squat: "back squat",
  "comp squat": "back squat",
  bench: "bench press",
  "conventional deadlift": "deadlift",
};

const COMP_BASELINE_KEYS = new Set(["squat", "bench press", "deadlift", "conventional deadlift", "sumo deadlift"]);

export function matchBaseline(
  ex: Pick<TemplateExercise, "exercise"> & { variation?: string | null },
  baselines: HistBaseline[],
): HistBaseline | undefined {
  const valid = baselines.filter((b) => Number(b.one_rm_kg) > 0);
  // "Back squat / Pause squat" is its own lift: resolve the variant name first.
  const resolved = resolveVariantExercise(ex.exercise, ex.variation).exercise;
  const name = normName(resolved);
  const exact = valid.find((b) => normName(b.exercise) === name);
  if (exact) return exact;
  const alias = BASELINE_ALIAS[name];
  const aliased = alias ? valid.find((b) => normName(b.exercise) === alias) : undefined;
  if (aliased) return aliased;
  // Shared competition identity (Back squat = Squat = Knäböj). Never variants,
  // never the other deadlift stance; a stance-named comp pull may use a generic deadlift.
  const key = baselineExerciseKey(resolved);
  if (!COMP_BASELINE_KEYS.has(key)) return undefined;
  const same = valid.find((b) => baselineExerciseKey(b.exercise) === key);
  if (same) return same;
  if (key === "sumo deadlift" || key === "conventional deadlift") return valid.find((b) => baselineExerciseKey(b.exercise) === "deadlift");
  // Templates write a plain "Deadlift" (saved as Conventional Deadlift); sumo lifters are
  // converted to "Sumo deadlift" before loads, so a plain pull uses the conventional max — never sumo.
  if (key === "deadlift") return valid.find((b) => baselineExerciseKey(b.exercise) === "conventional deadlift");
  return undefined;
}

function countLoadableExercises(weeks: TemplateWeek[], baselines: HistBaseline[]) {
  const seen = new Set<string>();
  let matched = 0;
  for (const w of weeks) {
    for (const s of w.sessions) {
      for (const e of s.exercises) {
        if (liftFamily(e) === 3) continue;
        const key = normName(e.exercise);
        if (seen.has(key)) continue;
        seen.add(key);
        if (matchBaseline(e, baselines)) matched++;
      }
    }
  }
  return { matched, total: seen.size };
}

// ---------- coach tuning (manual sliders on top of the engine) ----------

export interface CoachTuning {
  /** Global set multiplier applied to every working week. 0.7 – 1.3 */
  volume: number;
  /** RPE offset applied to working weeks (RIR moves the opposite way). −1.5 – +1.5 */
  intensity: number;
  /** Extra multiplier on isolation / accessory categories only. 0.5 – 1.5 */
  accessory: number;
  /** Extra multiplier on the main competition lifts (squat / bench / deadlift patterns). */
  mainLifts: number;
}

export const DEFAULT_TUNING: CoachTuning = {
  volume: 1,
  intensity: 0,
  accessory: 1,
  mainLifts: 1,
};

const MAIN_CATS: VolumeCategory[] = ["squat", "hinge", "horizontal-press"];
const ACCESSORY_CATS: VolumeCategory[] = [
  "horizontal-pull",
  "vertical-pull",
  "vertical-press",
  "quads",
  "hamstrings",
  "delts",
  "chest",
  "triceps",
  "biceps",
  "calves",
  "core",
];

export function isMainCategory(c: VolumeCategory): boolean {
  return MAIN_CATS.includes(c);
}
export function isAccessoryCategory(c: VolumeCategory): boolean {
  return ACCESSORY_CATS.includes(c);
}

// ---------- volume landmarks (Israetel-style weekly set ranges) ----------

/** [MEV, MRV] weekly working sets per category for an intermediate lifter. */
export const VOLUME_LANDMARKS: Record<VolumeCategory, [number, number]> = {
  squat: [6, 20],
  hinge: [4, 16],
  "horizontal-press": [6, 22],
  "vertical-press": [4, 16],
  "horizontal-pull": [6, 25],
  "vertical-pull": [6, 25],
  quads: [6, 22],
  hamstrings: [6, 20],
  delts: [6, 26],
  chest: [6, 22],
  triceps: [4, 20],
  biceps: [4, 20],
  calves: [6, 20],
  core: [0, 25],
};

export interface VolumeWarning {
  category: VolumeCategory;
  sets: number;
  level: "below-mev" | "above-mrv";
  message: string;
}

/** Weekly-set sanity check against MEV/MRV for the working (non-deload) weeks. */
export function volumeWarnings(weeks: TemplateWeek[], profile: StrengthVolumeProfile = DEFAULT_STRENGTH_VOLUME): VolumeWarning[] {
  const perWeek = templateWeeklySets(weeks);
  const out: VolumeWarning[] = [];
  for (const [cat, sets] of perWeek) {
    const factor = volumeFactorForCategory(cat, profile);
    const [baseMev, baseMrv] = VOLUME_LANDMARKS[cat] ?? [0, 99];
    const mev = Math.max(1, Math.round(baseMev * factor));
    const mrv = Math.max(mev, Math.round(baseMrv * factor));
    const n = Math.round(sets);
    if (n > mrv) {
      out.push({
        category: cat,
        sets: n,
        level: "above-mrv",
        message: `${categoryLabel(cat)}: ${n} sets/week is above the usual max recoverable volume (~${mrv}).`,
      });
    } else if (mev > 0 && n > 0 && n < mev) {
      out.push({
        category: cat,
        sets: n,
        level: "below-mev",
        message: `${categoryLabel(cat)}: ${n} sets/week is below the usual minimum effective volume (~${mev}).`,
      });
    }
  }
  return out.sort((a, b) => (a.level === b.level ? b.sets - a.sets : a.level === "above-mrv" ? -1 : 1));
}

// ---------- application ----------

interface SetSlot {
  key: string; // week|session|exercise index
  base: number;
  mult: number;
  cat: VolumeCategory;
  session: number;
}

/**
 * Hard floors so stacked reductions (fatigue + ease-in + ramp + coach slider)
 * can never collapse a plan into junk volume like "1 set of 3".
 */
export const VOLUME_FLOORS = {
  /** Lowest combined multiplier allowed on a working week. */
  minWorkingMultiplier: 0.6,
  /** Highest combined multiplier allowed on a working week. */
  maxWorkingMultiplier: 1.6,
  /** Minimum sets per exercise on a working week. */
  minSetsPerExercise: 2,
  /** Minimum sets per exercise on a deload week. */
  minSetsPerExerciseDeload: 1,
  /** A working session should never fall below this many working sets. */
  minSetsPerSession: 9,
  /** Main lifts (squat/bench/deadlift patterns) keep at least this many sets. */
  minSetsMainLift: 3,
} as const;

/** Max sets per accessory exercise after individual scaling (unless the template set more). */
export const ACCESSORY_SET_CAP = 5;

/**
 * Round a group of scaled set counts so the group total matches the exact
 * scaled total (largest-remainder). Without this, a −8% multiplier on 3-set
 * exercises rounds away to nothing.
 */
function distributeSets(slots: SetSlot[], minPerSlot: number): Map<string, number> {
  const out = new Map<string, number>();
  const byCat = new Map<VolumeCategory, SetSlot[]>();
  for (const s of slots) {
    const arr = byCat.get(s.cat) ?? [];
    arr.push(s);
    byCat.set(s.cat, arr);
  }
  for (const [, group] of byCat) {
    const floorFor = (g: SetSlot) => Math.min(g.base, minPerSlot);
    // Accessories never grow past 5 sets (or the template's own count if higher):
    // extra volume belongs on the main lifts, not stacked on one support exercise.
    const capFor = (g: SetSlot) =>
      isAccessoryCategory(g.cat) ? Math.max(g.base, ACCESSORY_SET_CAP) : 10;
    const exact = group.map((g) => Math.min(Math.max(g.base * g.mult, floorFor(g)), capFor(g)));
    const minTotal = group.reduce((a, g) => a + floorFor(g), 0);
    const target = clamp(Math.round(exact.reduce((a, b) => a + b, 0)), minTotal, 999);
    const floors = exact.map((v, i) => clamp(Math.floor(v), floorFor(group[i]), capFor(group[i])));
    let remaining = target - floors.reduce((a, b) => a + b, 0);
    const order = exact
      .map((v, i) => ({ i, frac: v - Math.floor(v) }))
      .sort((a, b) => b.frac - a.frac);
    let idx = 0;
    while (remaining > 0 && idx < order.length * 4) {
      const i = order[idx % order.length].i;
      if (floors[i] < capFor(group[i])) {
        floors[i] += 1;
        remaining -= 1;
      }
      idx += 1;
    }
    idx = 0;
    while (remaining < 0 && idx < order.length * 4) {
      const i = order[order.length - 1 - (idx % order.length)].i;
      if (floors[i] > floorFor(group[i])) {
        floors[i] -= 1;
        remaining += 1;
      }
      idx += 1;
    }
    group.forEach((g, i) => out.set(g.key, floors[i]));
  }
  return out;
}

/**
 * After scaling, top sets back up where the result is no longer a stimulus:
 * main lifts below 3 sets, weekly category volume under MEV (when the template
 * intended at least MEV), or a session that shrank below ~9 working sets.
 */
function enforceFloors(
  slots: SetSlot[],
  sets: Map<string, number>,
  isDeload: boolean,
  profile: StrengthVolumeProfile,
): void {
  if (isDeload) return;

  const get = (s: SetSlot) => sets.get(s.key) ?? s.base;
  const bump = (s: SetSlot) => sets.set(s.key, Math.min(get(s) + 1, Math.max(s.base, 10)));
  const canBump = (s: SetSlot) => get(s) < Math.max(s.base, VOLUME_FLOORS.minSetsPerExercise);

  // 1. Main lifts keep a real top-set block.
  for (const s of slots) {
    if (!isMainCategory(s.cat)) continue;
    const floor = Math.min(s.base, VOLUME_FLOORS.minSetsMainLift);
    if (get(s) < floor) sets.set(s.key, floor);
  }

  // 2. Weekly category volume vs MEV, never above what the template intended.
  const byCat = new Map<VolumeCategory, SetSlot[]>();
  for (const s of slots) {
    const arr = byCat.get(s.cat) ?? [];
    arr.push(s);
    byCat.set(s.cat, arr);
  }
  for (const [cat, group] of byCat) {
    const baseTotal = group.reduce((a, g) => a + g.base, 0);
    const [mev] = VOLUME_LANDMARKS[cat] ?? [0, 99];
    const floor = Math.min(Math.round(baseTotal * volumeFactorForCategory(cat, profile)), Math.round(mev * volumeFactorForCategory(cat, profile)));
    let guard = 0;
    while (group.reduce((a, g) => a + get(g), 0) < floor && guard++ < 60) {
      const next = group
        .filter(canBump)
        .sort((a, b) => get(a) / a.base - get(b) / b.base)[0];
      if (!next) break;
      bump(next);
    }
  }

  // 3. A session should still be worth travelling to the gym for.
  const bySession = new Map<number, SetSlot[]>();
  for (const s of slots) {
    const arr = bySession.get(s.session) ?? [];
    arr.push(s);
    bySession.set(s.session, arr);
  }
  for (const [, group] of bySession) {
    const baseTotal = group.reduce((a, g) => a + g.base, 0);
    const floor = Math.min(baseTotal, VOLUME_FLOORS.minSetsPerSession);
    let guard = 0;
    while (group.reduce((a, g) => a + get(g), 0) < floor && guard++ < 60) {
      const next = group
        .filter(canBump)
        .sort((a, b) => get(a) / a.base - get(b) / b.base)[0];
      if (!next) break;
      bump(next);
    }
  }
}


export function applyAdjustments(
  weeks: TemplateWeek[],
  adjustments: Adjustment[],
  h: HistoryInputs,
  tuning: CoachTuning = DEFAULT_TUNING,
  profile: StrengthVolumeProfile = DEFAULT_STRENGTH_VOLUME,
  opts: { skipFloors?: boolean; shortSessions?: boolean } = {},
): TemplateWeek[] {
  const global = adjustments.find((a) => a.kind === "global-volume")?.multiplier ?? 1;
  const byCat = new Map<VolumeCategory, number>();
  for (const a of adjustments) {
    if (a.kind === "category-volume" && a.category && a.multiplier) {
      byCat.set(a.category, a.multiplier);
    }
  }
  const ramp = adjustments.find((a) => a.kind === "ramp-in");
  const doLoads = adjustments.some((a) => a.kind === "loads");

  return weeks.map((w) => {
    // Only true light weeks are exempt from adjustments. Peak weeks and
    // low-volume templates (skipVolumeFloors) still get ramp-in, readiness
    // and coach intensity tuning on their working weeks — only the
    // MEV/minimum-set floors are skipped for those templates.
    const isDeload = w.kind === "deload" || w.kind === "taper";
    const inRamp = ramp && !isDeload && w.week_index <= (ramp.rampWeeks ?? 1);
    const rampMult = inRamp ? (ramp?.multiplier ?? 0.8) : 1;

    // 1. Collect every exercise in the week and its combined multiplier.
    const slots: SetSlot[] = [];
    w.sessions.forEach((s, si) => {
      s.exercises.forEach((e, ei) => {
        const cat = volumeCategory(e);
        const catMult = byCat.get(cat) ?? 1;
        const manual =
          tuning.volume *
          (isMainCategory(cat) ? tuning.mainLifts : 1) *
          (isAccessoryCategory(cat) ? tuning.accessory : 1) *
          volumeFactorForCategory(cat, profile);
        const readinessMult = w.week_index === 1 ? global : 1;
        const recoveryMult = readinessMult < 1 && rampMult < 1 ? Math.min(readinessMult, rampMult) : readinessMult * rampMult;
        const raw = isDeload ? manual : recoveryMult * catMult * manual;
        // Stacked cuts can multiply into junk volume — clamp the combined effect.
        const mult = isDeload
          ? raw
          : clamp(raw, VOLUME_FLOORS.minWorkingMultiplier, VOLUME_FLOORS.maxWorkingMultiplier);
        slots.push({ key: `${si}:${ei}`, base: e.target_sets, mult, cat, session: si });
      });
    });
    const setsByKey = distributeSets(
      slots,
      isDeload || opts.shortSessions ? VOLUME_FLOORS.minSetsPerExerciseDeload : VOLUME_FLOORS.minSetsPerExercise,
    );
    enforceFloors(slots, setsByKey, isDeload || opts.skipFloors === true, profile);


    return {
      ...w,
      notes: inRamp
        ? `${w.notes ? `${w.notes} ` : ""}Ramp-in week — reduced sets and RPE after time off.`
        : w.notes,
      sessions: w.sessions.map((s, si) => ({
        ...s,
        exercises: s.exercises.map((e, ei) => {
          const next: TemplateExercise = {
            ...e,
            target_sets: setsByKey.get(`${si}:${ei}`) ?? e.target_sets,
          };
          // Intensity: ramp-in cut first, then the coach's manual offset.
          const rpeDelta = (inRamp ? -1 : 0) + (isDeload ? 0 : tuning.intensity);
          if (rpeDelta !== 0) {
            if (next.target_rpe != null) {
              next.target_rpe = clamp(Number((next.target_rpe + rpeDelta).toFixed(1)), 5, 10);
            }
            if (next.target_rir != null) {
              next.target_rir = clamp(Math.round(next.target_rir - rpeDelta), 0, 6);
            }
          }
          if (doLoads && liftFamily(next) !== 3 && next.target_pct == null) {
            // 1.5-reps: load from the main lift's 1RM with a −20 % cut.
            const oneHalf = isOneAndHalfRep(e.exercise, e.variation);
            const parent = oneHalf ? oneAndHalfParent(e.exercise) : null;
            const b = parent ? matchBaseline({ exercise: parent }, h.baselines) : matchBaseline(e, h.baselines);
            if (b) {
              const kg = prescribedWeightKg({
                oneRmKg: b.one_rm_kg * (parent ? ONE_AND_HALF_LOAD_FACTOR : 1),
                reps: next.target_reps,
                metric: next.intensity_metric,
                rpe: next.target_rpe ?? null,
                rir: next.target_rir ?? null,
              });
              if (kg != null) next.target_weight_kg = kg;
            }
          }
          return next;
        }),
      })),
    };
  });
}

// ---------- template-level volume floors ----------

/** Per-exercise set caps used when topping a thin template back up to MEV. */
const SET_CAP_MAIN = 6;
const SET_CAP_ACCESSORY = 4;

/**
 * Raise a generated template's weekly volume to a realistic progressive-overload
 * floor: every trained category reaches at least MEV, and no working session is
 * left with token volume. Deload weeks are untouched (they are meant to be light).
 */
export function enforceTemplateFloors(weeks: TemplateWeek[]): TemplateWeek[] {
  return weeks.map((w) => {
    if (w.kind === "deload" || w.kind === "taper") return w;

    // Mutable copy of set counts.
    const counts = w.sessions.map((s) => s.exercises.map((e) => e.target_sets));
    const slots: Array<{ si: number; ei: number; cat: VolumeCategory; cap: number }> = [];
    w.sessions.forEach((s, si) =>
      s.exercises.forEach((e, ei) => {
        const cat = volumeCategory(e);
        slots.push({
          si,
          ei,
          cat,
          cap: isAccessoryCategory(cat) ? SET_CAP_ACCESSORY : SET_CAP_MAIN,
        });
      }),
    );
    const get = (s: { si: number; ei: number }) => counts[s.si][s.ei];

    const topUp = (group: typeof slots, floor: number) => {
      let guard = 0;
      const total = () => group.reduce((a, g) => a + get(g), 0);
      while (total() < floor && guard++ < 80) {
        const next = group
          .filter((g) => get(g) < g.cap)
          .sort((a, b) => get(a) - get(b))[0];
        if (!next) break;
        counts[next.si][next.ei] += 1;
      }
    };

    // 1. Weekly category volume ≥ MEV (only for categories the template trains).
    const byCat = new Map<VolumeCategory, typeof slots>();
    for (const s of slots) {
      const arr = byCat.get(s.cat) ?? [];
      arr.push(s);
      byCat.set(s.cat, arr);
    }
    for (const [cat, group] of byCat) {
      const [mev, mrv] = VOLUME_LANDMARKS[cat] ?? [0, 99];
      if (mev <= 0) continue;
      // Accessories stay at ≤ 4 sets per exercise even when that leaves the
      // category under MEV: in a strength block they support the main lifts
      // (which already give indirect volume, e.g. deadlifts → upper back), and
      // piling 6 sets into one accessory adds fatigue without helping the lifts.
      topUp(group, Math.min(mev, mrv));
    }

    // 2. No token sessions.
    const bySession = new Map<number, typeof slots>();
    for (const s of slots) {
      const arr = bySession.get(s.si) ?? [];
      arr.push(s);
      bySession.set(s.si, arr);
    }
    for (const [, group] of bySession) topUp(group, VOLUME_FLOORS.minSetsPerSession);

    return {
      ...w,
      sessions: w.sessions.map((s, si) => ({
        ...s,
        exercises: s.exercises.map((e, ei) => ({ ...e, target_sets: counts[si][ei] })),
      })),
    };
  });
}
