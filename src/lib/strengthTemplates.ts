// Strength program templates for coach inspiration.
// Inspired by: Milo Wolf (hypertrophy-forward, lengthened partials on isolations),
// Mike Tuscherer / RTS (autoregulated RPE, fatigue-aware progression),
// Josef Eriksson (Swedish powerlifting: technical high-frequency squats, competition specificity).
//
// All templates use RPE as the intensity metric and progress volume/intensity across weeks.
// Their light final week is available only as a coach opt-in, never a generation default.
//
// Frequency (days/week) is a first-class input: each template shapes its own session list
// for 3 / 4 / 5 / 6 days — condensing key work when frequency drops, adding targeted
// hypertrophy / weak-point days when it climbs. No blank "Day N" placeholders.

import { buildVolumeBenchWeeks } from "./volumeBench";
import { buildPeakingWeeks, type PeakSummary } from "@/lib/peaking";

export type IntensityMetric = "rpe" | "rir";

export interface TemplateExercise {
  exercise: string;
  variation?: string;
  target_sets: number;
  target_reps: number;
  target_rpe?: number;
  target_rir?: number;
  /** Optional prescribed working weight (set by the individualisation engine). */
  target_weight_kg?: number;
  /** Percent steering: fixed % of the exercise baseline (30–105). RPE/RIR stay empty. */
  target_pct?: number;
  intensity_metric: IntensityMetric;
  lengthened_partials?: boolean;
  last_set_to_failure?: boolean;
  notes?: string;
  /** Byggövning: the main lift this row builds. Never counts as main-lift sets, Mängd or EAk. */
  builder_lift?: "squat" | "bench" | "deadlift";
  /** Top of the rep range (double progression); target_reps is the bottom. */
  target_reps_max?: number;
  /** Weight step for double progression (byggövning). */
  weight_step_kg?: number;
  /** Percent rows: optional RPE ceiling (6–10). */
  rpe_cap?: number;
  /** Percent rows: last set is max reps. */
  last_set_max_reps?: boolean;
  /** Push rows carry their own rules version (fixed percent uses push-3.0-pct). */
  rules_version?: string;
}

export interface TemplateSession {
  day_of_week: number; // 1 = Mon ... 7 = Sun — assigned by adapter
  title: string;
  notes?: string;
  exercises: TemplateExercise[];
}

export interface TemplateWeek {
  week_index: number; // 1-based
  label: string;
  /**
   * What the week is for. Replaces all label/regex-based deload/peak
   * detection: "working" weeks get floors and adjustments, "deload"/"taper"
   * are light, "peak" weeks keep intensity but skip weak-point work,
   * "ramp" is a transition week into a peak.
   */
  kind: "working" | "deload" | "peak" | "taper" | "ramp";
  notes?: string;
  sessions: TemplateSession[];
}

export interface StrengthTemplate {
  id: string;
  name: string;
  short: string;
  goal: string;
  weeks: number;
  daysPerWeek: number; // template default
  minDays: number;
  maxDays: number;
  inspiration: string;
  buildWeeks: (daysPerWeek: number) => TemplateWeek[];
  /**
   * When present, the block is generated from the athlete's own logged history
   * (last ~3 months) instead of a fixed prescription.
   */
  buildFromHistory?: (
    daysPerWeek: number,
    summary: PeakSummary,
    opts?: { openers?: boolean; weeks?: number },
  ) => TemplateWeek[];
  /** Skip the generic MEV volume floors — used by intentionally low-volume blocks. */
  skipVolumeFloors?: boolean;
  /** Bound final prescriptions for short, full-body sessions after all modifiers. */
  sessionSetBudget?: number;
  /**
   * Fixed one-off week (e.g. the onboarding start week). Generated exactly as
   * written plus the athlete's deadlift stance: no resizing, history
   * adjustments, weak points, set protocols, singles, volume changes or push.
   */
  fixedPrescription?: boolean;
}

// ---------- helpers ----------

const RPE_RAMP = [7, 8, 8.5, 6];
const rpe = (w: number, offset = 0) =>
  Math.max(6, (RPE_RAMP[w - 1] ?? 8) + offset);
const standardVariantRpe = (w: number) => [7, 7.5, 8, 6][w - 1] ?? 8;

// Weekday schedule per frequency — spread for recovery.
const DAY_SCHEDULES: Record<number, number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 4, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};

function assignWeekdays(sessions: Omit<TemplateSession, "day_of_week">[]): TemplateSession[] {
  const n = sessions.length;
  const schedule = DAY_SCHEDULES[n] ?? DAY_SCHEDULES[4];
  return sessions.map((s, i) => ({ ...s, day_of_week: schedule[i] ?? i + 1 }));
}

// Volume scaler — when frequency drops we push a bit more work into remaining days
// (Tuscherer: MRV/day is elastic within ~20%); when it climbs we trim main-lift sets
// to leave room for the added session without blowing the weekly SFR budget.
function volumeScale(daysPerWeek: number, baseDays: number): number {
  if (daysPerWeek === baseDays) return 1;
  if (daysPerWeek < baseDays) return Math.min(1.25, 1 + 0.1 * (baseDays - daysPerWeek));
  return Math.max(0.8, 1 - 0.075 * (daysPerWeek - baseDays));
}

function scaleSets(sets: number, factor: number): number {
  return Math.max(2, Math.round(sets * factor));
}

function scaleExercises(exs: TemplateExercise[], factor: number): TemplateExercise[] {
  if (factor === 1) return exs;
  return exs.map((e) => ({ ...e, target_sets: scaleSets(e.target_sets, factor) }));
}

// Common accessory blocks
const backAccessory = (w: number): TemplateExercise[] => [
  {
    exercise: "Chest-supported row",
    target_sets: 3,
    target_reps: 10,
    target_rpe: rpe(w, -0.5),
    intensity_metric: "rpe",
    lengthened_partials: true,
    notes: "Last set: continue with partial reps in the stretched position, to failure",
  },
  {
    exercise: "Lat pulldown",
    target_sets: 3,
    target_reps: 12,
    target_rpe: rpe(w, -0.5),
    intensity_metric: "rpe",
  },
];

const armsAccessory = (w: number): TemplateExercise[] => [
  {
    exercise: "Cable triceps pushdown",
    target_sets: 3,
    target_reps: 12,
    target_rpe: rpe(w, -0.5),
    intensity_metric: "rpe",
    lengthened_partials: true,
  },
  {
    exercise: "Incline dumbbell curl",
    target_sets: 3,
    target_reps: 12,
    target_rpe: rpe(w, -0.5),
    intensity_metric: "rpe",
    lengthened_partials: true,
  },
];

// Bonus hypertrophy/weak-point sessions used when frequency > base
const armsShouldersPump = (w: number): Omit<TemplateSession, "day_of_week"> => ({
  title: "Arms + Shoulders (pump)",
  notes: "Pump session — high reps, controlled tempo, and partial reps in the stretched position.",
  exercises: [
    { exercise: "Overhead press", variation: "Dumbbell seated", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
    { exercise: "Lateral raise", target_sets: 4, target_reps: 15, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Skull crusher", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Incline dumbbell curl", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
  ],
});

const legsHypertrophy = (w: number): Omit<TemplateSession, "day_of_week"> => ({
  title: "Legs (hypertrophy)",
  notes: "Non-competition leg work — bring up quads/hamstrings without CNS cost.",
  exercises: [
    { exercise: "Bulgarian split squat", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
    { exercise: "Leg press", target_sets: 4, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Leg curl", target_sets: 4, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Standing calf raise", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
  ],
});

const upperHypertrophy = (w: number): Omit<TemplateSession, "day_of_week"> => ({
  title: "Upper body (hypertrophy)",
  notes: "Chest / back / arms pump — low CNS cost, complements the strength days.",
  exercises: [
    { exercise: "Incline dumbbell press", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Chest-supported row", target_sets: 4, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
    { exercise: "Cable chest fly", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Face pull", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
  ],
});

const backHypertrophy = (w: number): Omit<TemplateSession, "day_of_week"> => ({
  title: "Back + rear delts (hypertrophy)",
  notes: "Antagonist volume for pressing programs — supports scap health and bar path.",
  exercises: [
    { exercise: "Weighted chin-up", target_sets: 4, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Chest-supported row", target_sets: 4, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
    { exercise: "Face pull", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
    { exercise: "Rear-delt cable fly", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
  ],
});

const posteriorChainAccessory = (w: number): Omit<TemplateSession, "day_of_week"> => ({
  title: "Posterior chain (accessory)",
  notes: "Hamstrings, glutes, low-back conditioning — bulletproof the pull.",
  exercises: [
    { exercise: "Romanian deadlift", target_sets: 4, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Back extension", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
    { exercise: "Leg curl", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
    { exercise: "Weighted plank", target_sets: 3, target_reps: 30, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "seconds" },
  ],
});

// ---------- volume categories ----------
// Every exercise maps to a movement / muscle "volume category" so sessions can be
// combined and ordered sensibly: same-category work lands on the same day, and
// within a day exercises run heavy compound → assistance → isolation.

export type VolumeCategory =
  | "squat"
  | "hinge"
  | "horizontal-press"
  | "vertical-press"
  | "horizontal-pull"
  | "vertical-pull"
  | "quads"
  | "hamstrings"
  | "delts"
  | "chest"
  | "triceps"
  | "biceps"
  | "calves"
  | "core";

const CATEGORY_RULES: Array<[RegExp, VolumeCategory]> = [
  [/jump squat|squat jump|box jump|broad jump|hurdle hop|depth jump|plyo|bounding|skip/i, "quads"],
  // quads-biased accessories before the generic squat rule
  [/split squat|leg press|leg extension|lunge|step.?up|sissy squat|goblet squat|belt squat|cyclist squat|smith squat|leg machine/i, "quads"],
  [/front squat|back squat|pause squat|hack squat|box squat|safety bar|ssb|zercher|\bsquat\b/i, "squat"],
  [/reverse nordic/i, "quads"], // reverse nordic curl is quad-dominant
  [/leg curl|nordic|ham(string)? curl|ghr|glute.?ham raise/i, "hamstrings"],
  [/romanian|rdl|stiff.?leg|good morning|back extension|hyperextension|reverse hyper|hip thrust|glute bridge|glute|pull.?through|kettlebell swing/i, "hamstrings"],
  [/deficit push/i, "chest"], // deficit push-up, not a deficit deadlift
  [/deadlift|\bdl\b|block pull|rack pull|deficit|snatch grip|clean pull|trap bar|power clean|hang clean|\bclean\b|snatch\b|high pull/i, "hinge"],
  [/box jump|broad jump|jump squat|hurdle hop|depth jump|plyo|bounding|skip/i, "quads"],
  [/medicine ball|med ball|\bthrow\b|sled|carry|farmer|sprint/i, "core"],
  [/overhead press|shoulder press|military press|push press|jerk|landmine press|\bohp\b|arnold press|z press|machine shoulder press|strict press|behind.?the.?neck press/i, "vertical-press"],
  [/lateral raise|side raise|front raise|rear.?delt|reverse fly|reverse pec|face pull|upright row|shrug|pull.?apart|ytw|y.?raise/i, "delts"],
  [/bench|spoto|floor press|board press|pin press|larsen|\bdip\b|dips|jm press/i, "horizontal-press"],
  [/incline dumbbell press|incline press|chest fly|pec deck|cable fly|\bfly\b|flyes?\b|crossover|push.?up|chest press|machine press/i, "chest"],
  [/pulldown|chin.?up|pull.?up|lat prayer|straight.?arm|pullover/i, "vertical-pull"],
  [/row\b|rows\b|pendlay|seal row|t.?bar|meadows|inverted row/i, "horizontal-pull"],
  [/pushdown|skull|triceps|tricep|overhead extension|kickback|close.?grip/i, "triceps"],
  [/wrist curl/i, "core"], // forearm/grip work, not biceps
  [/curl|biceps|bicep|hammer|preacher/i, "biceps"],
  [/calf|calves|soleus|tibialis/i, "calves"],
  [/abductor|hip abduction|clamshell|monster walk/i, "hamstrings"],
  [/adductor|hip adduction/i, "quads"],
  [/plank|ab wheel|hanging leg|leg raise|crunch|sit.?up|core|pallof|dead.?bug|bird.?dog|copenhagen|rotation/i, "core"],
  // grip & conditioning — tracked as general/core work
  [/dead hang|plate pinch|grip|wrist|assault bike|air bike|stairmaster|jump rope|rower|erg|bike|treadmill/i, "core"],
];

export function volumeCategory(e: Pick<TemplateExercise, "exercise" | "variation">): VolumeCategory {
  const text = `${e.exercise} ${e.variation ?? ""}`;
  for (const [re, cat] of CATEGORY_RULES) if (re.test(text)) return cat;
  return "core";
}

/** True when the name matched no classifier rule (fell through to "core"). */
export function isUnclassified(e: Pick<TemplateExercise, "exercise" | "variation">): boolean {
  const text = `${e.exercise} ${e.variation ?? ""}`;
  return !CATEGORY_RULES.some(([re]) => re.test(text));
}

// Order inside a session: primary strength patterns first, then assistance, then isolation.
const CATEGORY_ORDER: VolumeCategory[] = [
  "squat",
  "hinge",
  "horizontal-press",
  "vertical-press",
  "vertical-pull",
  "horizontal-pull",
  "quads",
  "hamstrings",
  "chest",
  "delts",
  "triceps",
  "biceps",
  "calves",
  "core",
];

function categoryRank(c: VolumeCategory): number {
  const i = CATEGORY_ORDER.indexOf(c);
  return i === -1 ? CATEGORY_ORDER.length : i;
}

function sessionCategories(s: Omit<TemplateSession, "day_of_week">): Set<VolumeCategory> {
  return new Set(s.exercises.map(volumeCategory));
}

// Merge duplicate movements (same exercise + variation) instead of listing them twice,
// then order by volume category so the day reads compound → assistance → isolation.
function normalizeExercises(exs: TemplateExercise[]): TemplateExercise[] {
  const byKey = new Map<string, TemplateExercise>();
  const order: string[] = [];
  for (const e of exs) {
    const key = `${e.exercise.toLowerCase()}|${(e.variation ?? "").toLowerCase()}`;
    const prev = byKey.get(key);
    if (prev) {
      byKey.set(key, {
        ...prev,
        target_sets: Math.min(8, prev.target_sets + Math.max(1, Math.round(e.target_sets * 0.5))),
        notes: prev.notes ?? e.notes,
      });
    } else {
      byKey.set(key, e);
      order.push(key);
    }
  }
  return order
    .map((k, i) => ({ e: byKey.get(k)!, i }))
    .sort((a, b) => {
      const d = categoryRank(volumeCategory(a.e)) - categoryRank(volumeCategory(b.e));
      return d !== 0 ? d : a.i - b.i;
    })
    .map((x) => x.e);
}

function normalizeSession(s: Omit<TemplateSession, "day_of_week">): Omit<TemplateSession, "day_of_week"> {
  return { ...s, exercises: normalizeExercises(s.exercises) };
}

// Merge an "extra" session into the day that already trains the same categories.
// Carry the highest-priority work (by category rank) and fold the sets in.
function mergeSessionInto(
  base: Omit<TemplateSession, "day_of_week">,
  extra: Omit<TemplateSession, "day_of_week">,
  factor: number,
): Omit<TemplateSession, "day_of_week"> {
  const carryover = [...extra.exercises]
    .sort((a, b) => categoryRank(volumeCategory(a)) - categoryRank(volumeCategory(b)))
    .slice(0, 2)
    .map((e) => ({
      ...e,
      target_sets: scaleSets(e.target_sets, 0.6), // half-ish, folded in
      notes: e.notes ? `${e.notes} (folded from ${extra.title})` : `Folded from ${extra.title}`,
    }));
  return normalizeSession({
    ...base,
    exercises: [...scaleExercises(base.exercises, factor), ...carryover],
    notes: base.notes
      ? `${base.notes} Folded in top work from ${extra.title}.`
      : `Folded in top work from ${extra.title}.`,
  });
}

// Pick the kept day that shares the most volume categories with the dropped one,
// so e.g. a pull day folds into the other hinge/pull day rather than onto bench day.
function bestMergeTarget(
  kept: Omit<TemplateSession, "day_of_week">[],
  extra: Omit<TemplateSession, "day_of_week">,
  loads: number[],
): number {
  const extraCats = sessionCategories(extra);
  let bestIdx = 0;
  let bestScore = -Infinity;
  kept.forEach((s, i) => {
    const cats = sessionCategories(s);
    let overlap = 0;
    for (const c of extraCats) if (cats.has(c)) overlap++;
    const score = overlap * 10 - loads[i] * 3 - s.exercises.length;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  });
  return bestIdx;
}

// Generic adapter: given base sessions (in priority order) and bonus builders,
// produce exactly `daysPerWeek` sessions with weekday assignments.
function adaptSessions(
  base: Omit<TemplateSession, "day_of_week">[],
  bonusBuilders: Array<() => Omit<TemplateSession, "day_of_week">>,
  daysPerWeek: number,
): TemplateSession[] {
  const baseDays = base.length;
  const factor = volumeScale(daysPerWeek, baseDays);
  let out: Omit<TemplateSession, "day_of_week">[];

  if (daysPerWeek === baseDays) {
    out = base.map(normalizeSession);
  } else if (daysPerWeek < baseDays) {
    // Merge trailing sessions into the day that trains the same categories.
    const kept = base
      .slice(0, daysPerWeek)
      .map((s) => normalizeSession({ ...s, exercises: scaleExercises(s.exercises, factor) }));
    const loads = kept.map(() => 0);
    for (const extra of base.slice(daysPerWeek)) {
      const idx = bestMergeTarget(kept, extra, loads);
      kept[idx] = mergeSessionInto(kept[idx], extra, 1);
      loads[idx] += 1;
    }
    out = kept;
  } else {
    // More days than base — scale main sessions down slightly, then add the bonus
    // session that covers the least-trained volume categories.
    const scaled = base.map((s) => normalizeSession({ ...s, exercises: scaleExercises(s.exercises, factor) }));
    const need = daysPerWeek - baseDays;
    const bonuses: Omit<TemplateSession, "day_of_week">[] = [];
    const counts = new Map<VolumeCategory, number>();
    for (const s of scaled) for (const e of s.exercises) {
      const c = volumeCategory(e);
      counts.set(c, (counts.get(c) ?? 0) + e.target_sets);
    }
    const remaining = bonusBuilders.map((b) => b());
    for (let i = 0; i < need; i++) {
      if (remaining.length === 0) break;
      // Lowest existing volume in the categories a candidate covers wins.
      let bestIdx = 0;
      let bestScore = Infinity;
      remaining.forEach((cand, ci) => {
        const cats = [...sessionCategories(cand)];
        const score = cats.reduce((sum, c) => sum + (counts.get(c) ?? 0), 0) / Math.max(1, cats.length);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = ci;
        }
      });
      const chosen = remaining.splice(bestIdx, 1)[0];
      for (const e of chosen.exercises) {
        const c = volumeCategory(e);
        counts.set(c, (counts.get(c) ?? 0) + e.target_sets);
      }
      bonuses.push(normalizeSession(chosen));
      if (remaining.length === 0) remaining.push(...bonusBuilders.map((b) => b()));
    }
    out = [...scaled, ...bonuses];
  }

  return assignWeekdays(out);
}



// ---------- Template 1: Standard Powerlifting ----------

function standardPowerlifting(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const label = isDeload ? "Deload" : `Accumulation ${w}`;
    const mainSets = isDeload ? 2 : w === 1 ? 4 : 5;
    const mainReps = isDeload ? 3 : w === 3 ? 3 : 5;

    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Squat + Bench (heavy)",
        notes: "Competition squat first, while you're fresh — technique gets full priority.",
        exercises: [
          { exercise: "Back squat", variation: "Competition stance", target_sets: mainSets, target_reps: mainReps, target_rpe: rpe(w), intensity_metric: "rpe", notes: "Top set + back-off sets at same RPE" },
          { exercise: "Bench press", variation: "Competition grip & pause", target_sets: mainSets, target_reps: mainReps, target_rpe: rpe(w), intensity_metric: "rpe" },
          ...backAccessory(w),
        ],
      },
      {
        title: "Deadlift + Bench (volume)",
        exercises: [
          { exercise: "Deadlift", variation: "Competition stance", target_sets: mainSets, target_reps: mainReps, target_rpe: rpe(w), intensity_metric: "rpe", notes: "Reset each rep. Cut set if bar speed drops." },
          { exercise: "Bench press", variation: "Touch-and-go", target_sets: isDeload ? 2 : 5, target_reps: 8, target_rpe: standardVariantRpe(w), intensity_metric: "rpe" },
          ...armsAccessory(w),
        ],
      },
      {
        title: "Squat (volume) + Bench variation",
        exercises: [
          { exercise: "Back squat", variation: "Pause squat / tempo", target_sets: isDeload ? 2 : 5, target_reps: 5, target_rpe: standardVariantRpe(w), intensity_metric: "rpe", notes: "3s pause in the hole. ~85% of comp top set." },
          { exercise: "Close-grip bench", target_sets: isDeload ? 2 : 3, target_reps: 8, target_rpe: standardVariantRpe(w), intensity_metric: "rpe" },
          ...backAccessory(w),
        ],
      },
      {
        title: "Deadlift variation + Overhead",
        exercises: [
          { exercise: "Deficit deadlift", target_sets: isDeload ? 2 : 4, target_reps: 5, target_rpe: standardVariantRpe(w), intensity_metric: "rpe", notes: "1-2 inch deficit. Off the floor emphasis." },
          { exercise: "Overhead press", target_sets: 3, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...armsAccessory(w),
        ],
      },
    ];

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label,
      notes: isDeload
        ? "Deload: cut volume ~50% and hold ~RPE 6 — a lighter week so your body recovers before the next block."
        : `Week ${w}/3 accumulation. RPE ${RPE_RAMP[w - 1]}. Add ~2.5kg on top set if last set was ≤ target RPE.`,
      sessions: adaptSessions(base, [() => armsShouldersPump(w), () => legsHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 2: Squat Focus ----------

function squatFocus(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Heavy comp squat + Bench",
        exercises: [
          { exercise: "Back squat", variation: "Competition stance", target_sets: isDeload ? 2 : 4, target_reps: isDeload ? 3 : w === 3 ? 3 : 5, target_rpe: rpe(w), intensity_metric: "rpe" },
          { exercise: "Bench press", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...backAccessory(w),
        ],
      },
      {
        title: "Pause squat + Deadlift",
        exercises: [
          { exercise: "Pause squat", target_sets: isDeload ? 2 : 4, target_reps: 3, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "3s pause. Technical rehearsal + bottom-position strength." },
          { exercise: "Deadlift", target_sets: isDeload ? 2 : 3, target_reps: 3, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          { exercise: "Bulgarian split squat", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
        ],
      },
      {
        title: "Volume squat + Bench",
        exercises: [
          { exercise: "Back squat", variation: "High-bar or tempo", target_sets: isDeload ? 2 : 5, target_reps: 5, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "~80% of comp top set." },
          { exercise: "Bench press", variation: "Touch-and-go", target_sets: 3, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...armsAccessory(w),
        ],
      },
      {
        title: "Squat accessories + Posterior chain",
        exercises: [
          { exercise: "Front squat", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          { exercise: "Romanian deadlift", target_sets: 3, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Leg curl", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
        ],
      },
    ];

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Squat block W${w}`,
      notes: isDeload
        ? "Deload week — hold RPE 6, half the working sets."
        : "Squat 3× per week — frequent practice builds technique. Rotate stance/tempo to spread joint stress.",
      sessions: adaptSessions(base, [() => upperHypertrophy(w), () => legsHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 3: Bench Focus ----------

function benchFocus(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Heavy comp bench + Squat",
        exercises: [
          { exercise: "Bench press", variation: "Competition grip & pause", target_sets: isDeload ? 2 : 5, target_reps: isDeload ? 3 : w === 3 ? 3 : 5, target_rpe: rpe(w), intensity_metric: "rpe" },
          { exercise: "Back squat", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...backAccessory(w),
        ],
      },
      {
        title: "Bench variation + Deadlift",
        exercises: [
          { exercise: "Close-grip bench", target_sets: isDeload ? 2 : 4, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Triceps + lockout emphasis." },
          { exercise: "Deadlift", target_sets: isDeload ? 2 : 3, target_reps: 3, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...armsAccessory(w),
        ],
      },
      {
        title: "Volume bench + Upper accessories",
        exercises: [
          { exercise: "Bench press", variation: "Touch-and-go", target_sets: isDeload ? 2 : 5, target_reps: 6, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Same movement, higher reps — build muscle, not maximal strength." },
          { exercise: "Incline dumbbell press", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Chest-supported row", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
        ],
      },
      {
        title: "Bench technique + Overhead",
        exercises: [
          { exercise: "Spoto press", target_sets: isDeload ? 2 : 4, target_reps: 4, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "1cm off chest pause. Bar-path control." },
          { exercise: "Overhead press", target_sets: 3, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          { exercise: "Face pull", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Rear delt / cuff health." },
        ],
      },
    ];

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Bench block W${w}`,
      notes: isDeload
        ? "Deload — keep bench technique via light singles, drop volume."
        : "3× bench / week. Comp bench heavy, variation for volume, accessories for balanced training.",
      sessions: adaptSessions(base, [() => armsShouldersPump(w), () => backHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 4: Deadlift Focus ----------

function deadliftFocus(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Heavy comp deadlift + Bench",
        exercises: [
          { exercise: "Deadlift", variation: "Competition stance", target_sets: isDeload ? 2 : 4, target_reps: isDeload ? 2 : w === 3 ? 2 : 3, target_rpe: rpe(w), intensity_metric: "rpe", notes: "Reset each rep. Cut set on any rounding." },
          { exercise: "Bench press", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...backAccessory(w),
        ],
      },
      {
        title: "Squat + posterior chain",
        exercises: [
          { exercise: "Back squat", variation: "Low-bar", target_sets: isDeload ? 2 : 4, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Squat pattern carries deadlift starting strength." },
          { exercise: "Romanian deadlift", target_sets: isDeload ? 2 : 4, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Back extension", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
        ],
      },
      {
        title: "Deadlift variation + Bench",
        exercises: [
          { exercise: "Deficit deadlift", target_sets: isDeload ? 2 : 4, target_reps: 3, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "1-2 inch deficit. Bar off the floor speed." },
          { exercise: "Bench press", variation: "Touch-and-go", target_sets: 4, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          ...armsAccessory(w),
        ],
      },
      {
        title: "Lockout + upper back",
        exercises: [
          { exercise: "Block pull", variation: "2-inch block", target_sets: isDeload ? 2 : 3, target_reps: 3, target_rpe: rpe(w), intensity_metric: "rpe", notes: "Lockout overload. Heavier than comp pull." },
          { exercise: "Pendlay row", target_sets: 4, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          { exercise: "Weighted chin-up", target_sets: 3, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
        ],
      },
    ];

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Deadlift block W${w}`,
      notes: isDeload
        ? "Deload — light singles to keep the pattern, no back-offs."
        : "2× pull / week + posterior chain. Deficit for off-the-floor, block/pause for lockout.",
      sessions: adaptSessions(base, [() => posteriorChainAccessory(w), () => upperHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 5: Bench Only + Accessories (base 3 days) ----------

function benchOnlyAccessories(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Heavy comp bench + Triceps",
        exercises: [
          { exercise: "Bench press", variation: "Competition grip & pause", target_sets: isDeload ? 2 : 5, target_reps: isDeload ? 3 : w === 3 ? 3 : 5, target_rpe: rpe(w), intensity_metric: "rpe" },
          { exercise: "Close-grip bench", target_sets: isDeload ? 2 : 3, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
          { exercise: "Cable triceps pushdown", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true, last_set_to_failure: true },
          { exercise: "Chest-supported row", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Antagonist balance." },
        ],
      },
      {
        title: "Bench variation + Chest hypertrophy",
        exercises: [
          { exercise: "Spoto press", target_sets: isDeload ? 2 : 4, target_reps: 4, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "1cm off chest pause — bar path & tightness." },
          { exercise: "Incline dumbbell press", target_sets: isDeload ? 2 : 4, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Cable chest fly", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true, notes: "Full stretch at the bottom, controlled tempo." },
          { exercise: "Face pull", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
        ],
      },
      {
        title: "Volume bench + Overhead + Arms",
        exercises: [
          { exercise: "Bench press", variation: "Touch-and-go", target_sets: isDeload ? 2 : 5, target_reps: 6, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
          { exercise: "Overhead press", target_sets: isDeload ? 2 : 3, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Shoulder health + lockout carryover." },
          { exercise: "Skull crusher", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Incline dumbbell curl", target_sets: 3, target_reps: 12, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true, notes: "Elbow health." },
        ],
      },
    ];

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Bench-only W${w}`,
      notes: isDeload
        ? "Deload week."
        : "Bench-only specialization. Every session serves the press.",
      sessions: adaptSessions(base, [() => backHypertrophy(w), () => armsShouldersPump(w), () => upperHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 6: Athletic / Power (base 3 days, 2–4) ----------
// For field-sport, running and general-fitness athletes: explosive triple-extension
// work (power cleans, jumps, throws) paired with full-body strength. Lower RPE
// ceilings on speed work — power dies under fatigue, so never grind cleans.

function athleticPower(daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const powerSets = isDeload ? 2 : w === 3 ? 4 : 3;
    // Speed work stays submaximal: RPE 6.5–7.5, never to failure.
    const speedRpe = Math.min(7.5, rpe(w, -1.5));

    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Power — clean + jumps + squat",
        notes: "Explosive work first, fresh. Full recovery between power sets.",
        exercises: [
          { exercise: "Power clean", variation: "From hang", target_sets: powerSets, target_reps: 3, target_rpe: speedRpe, intensity_metric: "rpe", notes: "Fast reps only — stop the set when bar speed drops." },
          { exercise: "Box jump", target_sets: 3, target_reps: 5, target_rpe: speedRpe, intensity_metric: "rpe", notes: "Max intent, full rest. Step down, don't jump down." },
          { exercise: "Back squat", variation: "High-bar", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Athletic stance, controlled — strength base, not maxing." },
          { exercise: "Romanian deadlift", target_sets: isDeload ? 2 : 3, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
        ],
      },
      {
        title: "Upper power + strength",
        exercises: [
          { exercise: "Push press", target_sets: powerSets, target_reps: 3, target_rpe: speedRpe, intensity_metric: "rpe", notes: "Leg drive into the press — power transfer like a throw." },
          { exercise: "Medicine ball chest throw", target_sets: 3, target_reps: 5, target_rpe: speedRpe, intensity_metric: "rpe", notes: "Max intent against a wall. Replaces heavy bench volume." },
          { exercise: "Bench press", target_sets: isDeload ? 2 : 3, target_reps: 6, target_rpe: rpe(w, -1), intensity_metric: "rpe" },
          { exercise: "Weighted chin-up", target_sets: isDeload ? 2 : 3, target_reps: 6, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
          { exercise: "Face pull", target_sets: 3, target_reps: 15, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Shoulder health for throwing / contact." },
        ],
      },
      {
        title: "Full body strength + unilateral",
        exercises: [
          { exercise: "Trap bar deadlift", target_sets: isDeload ? 2 : 3, target_reps: 5, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Athlete-friendly pull — easier to recover from around running." },
          { exercise: "Bulgarian split squat", target_sets: 3, target_reps: 8, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Single-leg strength + balance — carries to sprinting and cutting." },
          { exercise: "Nordic hamstring curl", target_sets: 3, target_reps: 5, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", notes: "Eccentric hamstring protection. Control the way down." },
          { exercise: "Pallof press", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -1), intensity_metric: "rpe", notes: "Anti-rotation core — transfers force between hips and shoulders." },
          { exercise: "Standing calf raise", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe", lengthened_partials: true },
        ],
      },
    ];

    const speedDay = (): Omit<TemplateSession, "day_of_week"> => ({
      title: "Speed + core (bonus)",
      notes: "Low CNS cost — pairs fine with a running schedule.",
      exercises: [
        { exercise: "Jump squat", variation: "Bar or trap bar, ~30% squat", target_sets: 4, target_reps: 3, target_rpe: speedRpe, intensity_metric: "rpe", notes: "Max intent. Reset every rep." },
        { exercise: "Broad jump", target_sets: 3, target_reps: 4, target_rpe: speedRpe, intensity_metric: "rpe" },
        { exercise: "Ab wheel rollout", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
        { exercise: "Hanging leg raise", target_sets: 3, target_reps: 10, target_rpe: rpe(w, -0.5), intensity_metric: "rpe" },
      ],
    });

    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Athletic block W${w}`,
      notes: isDeload
        ? "Deload — half sets, keep the explosive work crisp at low volume."
        : `Week ${w}/3. Power work is intent-based: stop sets when speed drops, never grind. Built to coexist with running or sport practice — lift after speed work, or on separate days.`,
      sessions: adaptSessions(base, [() => speedDay(), () => upperHypertrophy(w)], daysPerWeek),
    };
  });
}

// ---------- Template 7: Strength for runners (2 days, fixed) ----------
// Heavy, low-rep strength + plyometrics improve running economy without adding
// body mass (Støren 2008, Beattie 2014, Blagrove 2018 review). Strength work cuts
// overuse injuries roughly in half (Lauersen 2014). Calf/soleus capacity, tibialis,
// adductors (Copenhagen) and hamstrings (Nordic) cover the usual running injuries.
// Day A = heavy + power after an easy run, Day B = prehab that must not cause soreness.

function runnerStrength(_daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const isDeload = w === 4;
    const heavy = [7, 7.5, 8, 6][w - 1];
    const acc = [7, 7.5, 7.5, 6][w - 1];
    const s = (n: number) => (isDeload ? Math.max(1, n - 1) : n);
    const base: Omit<TemplateSession, "day_of_week">[] = [
      {
        title: "Styrka A — tungt + explosivt",
        notes: "Efter ett lugnt pass, inte dagen före kvalitet. Hopprep och kraftövningar först, utvilad. Inga set till failure.",
        exercises: [
          { exercise: "Jump rope", target_sets: s(3), target_reps: 30, target_rpe: 6, intensity_metric: "rpe", notes: "Reps = sekunder. Låga, snabba studs. Stryk om smalbenen inte är tysta." },
          { exercise: "Power clean", variation: "From knee", target_sets: s(w === 3 ? 4 : 3), target_reps: 2, target_rpe: Math.min(7.5, heavy), intensity_metric: "rpe", notes: "Snabba reps. Avsluta setet när stången går långsammare." },
          { exercise: "Trap bar deadlift", target_sets: s(w === 1 ? 2 : 3), target_reps: 4, target_rpe: heavy, intensity_metric: "rpe", notes: "Tungt men aldrig malande. Tung styrka med få reps förbättrar löpekonomin utan att bygga massa." },
          { exercise: "Bulgarian split squat", target_sets: s(2), target_reps: 6, target_rpe: acc, intensity_metric: "rpe", notes: "Per ben. Kontrollerat ned, kraftfullt upp." },
          { exercise: "Seated calf raise", target_sets: s(3), target_reps: 8, target_rpe: acc, intensity_metric: "rpe", lengthened_partials: true, notes: "Soleus tar störst last i löpsteget. Tungt, paus i botten." },
          { exercise: "Single-leg heel raise", variation: "Big toe press", target_sets: s(2), target_reps: 12, target_rpe: acc, intensity_metric: "rpe", notes: "Per ben. Tryck ned stortån hela vägen upp." },
          { exercise: "Lying leg curl", target_sets: s(2), target_reps: 8, target_rpe: acc, intensity_metric: "rpe" },
          { exercise: "Hanging knee raise", variation: "Lengthened hip flexor", target_sets: s(2), target_reps: 10, target_rpe: acc, intensity_metric: "rpe", notes: "Starta från helt utsträckt höft. Alternativ: psoas-march med band." },
        ],
      },
      {
        title: "Styrka B — prehab + överkropp",
        notes: "Ska inte ge träningsvärk. Lätt nog att köras dagen efter kvalitet eller två dagar före långpass.",
        exercises: [
          { exercise: "Isometric calf raise", target_sets: s(4), target_reps: 30, target_rpe: 7, intensity_metric: "rpe", notes: "Reps = sekunder. Tungt, raka eller lätt böjda knän." },
          { exercise: "Tibialis raise", target_sets: s(2), target_reps: 20, target_rpe: acc, intensity_metric: "rpe", notes: "Skydd för skenbenet." },
          { exercise: "Isometric ankle inversion", target_sets: s(3), target_reps: 30, target_rpe: 6, intensity_metric: "rpe", notes: "Reps = sekunder. Band eller mot vägg." },
          { exercise: "Single-leg Romanian deadlift", target_sets: s(2), target_reps: 8, target_rpe: acc, intensity_metric: "rpe", notes: "Per ben. Höften rak, balans och baksida." },
          { exercise: "Hip abduction", target_sets: s(2), target_reps: 15, target_rpe: acc, intensity_metric: "rpe" },
          { exercise: "Copenhagen plank", target_sets: s(2), target_reps: 20, target_rpe: 7, intensity_metric: "rpe", notes: "Reps = sekunder per sida. Kort hävarm (knä på bänken) om det är nytt." },
          { exercise: "Side plank", target_sets: s(2), target_reps: 20, target_rpe: 6, intensity_metric: "rpe", notes: "Reps = sekunder per sida." },
          { exercise: "Pull-up", target_sets: s(3), target_reps: 6, target_rpe: acc, intensity_metric: "rpe" },
          { exercise: "Push-up", target_sets: s(2), target_reps: 12, target_rpe: acc, intensity_metric: "rpe" },
        ],
      },
    ];
    return {
      week_index: w,
      kind: isDeload ? "deload" : "working",
      label: isDeload ? "Deload" : `Löparstyrka V${w}`,
      notes: isDeload
        ? "Deload — ett set mindre per övning, samma vikter som vecka 1."
        : "Löparstyrka: tungt med få reps och explosivt, plus prehab för vader, skenben, höft och ljumske. Lägg pass A efter ett lugnt pass och minst 48 h före långpass eller kvalitet. Tappa löpningen före styrkan i tävlingsveckan.",
      sessions: base.map((b, i) => ({ ...normalizeSession(b), day_of_week: i === 0 ? 1 : 5 })) as TemplateSession[],
    };
  });
}

// ---------- Registry ----------

function fullBody50(_daysPerWeek: number): TemplateWeek[] {
  return [1, 2, 3, 4].map((w) => {
    const deload = w === 4;
    const effort = [7, 7.5, 8, 6][w - 1] ?? 7;
    const exercise = (name: string, sets: number, reps: number, notes: string, variation?: string): TemplateExercise => ({
      exercise: name, variation, target_sets: deload ? Math.max(1, sets - 1) : sets,
      target_reps: reps, target_rpe: effort, intensity_metric: "rpe", notes,
    });
    const mainRest = "Vila 2–3 minuter mellan arbetsset. Ta längre vila om tekniken eller mål-RPE kräver det.";
    const accessoryRest = "Vila 60–90 sekunder. Behåll 2–3 reps i reserv.";
    return {
      week_index: w, kind: deload ? "deload" : "working", label: deload ? "Deload" : `Helkropp V${w}`,
      notes: deload
        ? "Lättare vecka: färre set och RPE 6. Passet blir kortare."
        : "Två helkroppspass med minst två vilodagar emellan. Vecka 1–3: RPE 7, 7,5 och 8. Höj vikten med minsta möjliga steg när alla reps klaras inom mål-RPE; annars behåll eller sänk vikten. Inga set till failure.",
      sessions: assignWeekdays([
        {
          title: "Helkropp A — knäböj + bänk",
          notes: "Cirka 50 minuter inklusive 8–10 minuters uppvärmning och stegringsset, utan separat morgonflow. Knäböj och bänk görs var för sig. Växla vid behov mellan rodd och Pallof press för att spara tid, utan att korta vilan för huvudlyften. Tiden varierar med vilobehov och tillgång till utrustning.",
          exercises: [
            exercise("Back squat", 3, 5, mainRest, "Competition stance"),
            exercise("Bench press", 3, 6, mainRest, "Competition grip & pause"),
            exercise("Romanian deadlift", 2, 8, "Kontrollerat ned. " + accessoryRest),
            exercise("Chest-supported row", 2, 10, accessoryRest),
            exercise("Pallof press", 2, 10, "10 reps per sida. " + accessoryRest),
          ],
        },
        {
          title: "Helkropp B — marklyft + press",
          notes: "Cirka 50 minuter inklusive 8–10 minuters uppvärmning och stegringsset, utan separat morgonflow. Marklyft först, sedan axelpress. Växla vid behov mellan latsdrag och lårcurl. Ta den vila som behövs för rena reps; tidsmålet går inte före tekniken.",
          exercises: [
            exercise("Deadlift", 3, 4, "Återställ mellan reps. " + mainRest, "Competition stance"),
            exercise("Overhead press", 3, 6, mainRest),
            exercise("Leg press", 2, 10, accessoryRest),
            exercise("Lat pulldown", 2, 10, accessoryRest),
            exercise("Leg curl", 2, 10, accessoryRest),
          ],
        },
      ]),
    };
  });
}

// ---------- Start week (coach-selected onboarding, 1 week, 2–4 days) ----------
// One filmed maximal triple (RPE 10) per competition lift, plus moderate
// powerbuilding work (3 × 8–12 @ RPE 8) to fill the sessions. Gives the coach
// technique video and a first look at how the athlete handles the work. One
// week says little about volume tolerance; the next block decides that.

export const START_WEEK_TRIPLE_NOTE =
  "Arbeta upp i stegringsset till en maximal trea med godkänd teknik. RPE 10 betyder inga reps kvar. Filma det tyngsta setet från sidan, gärna även snett framifrån. Avsluta stegringen om tekniken bryter ihop eller stången stannar, och logga den tyngsta godkända trean.";

function startWeek(daysPerWeek: number): TemplateWeek[] {
  const triple = (exercise: string, variation: string): TemplateExercise => ({
    exercise, variation, target_sets: 1, target_reps: 3, target_rpe: 10, intensity_metric: "rpe", notes: START_WEEK_TRIPLE_NOTE,
  });
  const pb = (exercise: string, reps: number, notes?: string): TemplateExercise => ({
    exercise, target_sets: 3, target_reps: reps, target_rpe: 8, intensity_metric: "rpe",
    notes: notes ?? "Vila 60–90 sekunder. Två reps kvar i varje set.",
  });
  const squat = triple("Back squat", "Competition stance");
  const bench = triple("Bench press", "Competition grip & pause");
  const pull = triple("Deadlift", "Competition stance");
  const sessionNote = "Värm upp ordentligt och ta 3–5 minuter vila före trean. Powerbuildingövningarna görs efter trean.";
  const days = Math.max(2, Math.min(4, daysPerWeek));
  const sessions: Omit<TemplateSession, "day_of_week">[] = days === 2
    ? [
        { title: "Startvecka — maxtrea knäböj + bänk", notes: `${sessionNote} Knäböj först, sedan bänk.`, exercises: [squat, bench, pb("Leg press", 10), pb("Chest-supported row", 10), pb("Cable triceps pushdown", 12)] },
        { title: "Startvecka — maxtrea marklyft", notes: sessionNote, exercises: [pull, pb("Incline dumbbell press", 10), pb("Lat pulldown", 10), pb("Leg curl", 12), pb("Lateral raise", 12)] },
      ]
    : [
        { title: "Startvecka — maxtrea knäböj", notes: sessionNote, exercises: [squat, pb("Leg press", 10), pb("Leg curl", 12), pb("Standing calf raise", 12)] },
        { title: "Startvecka — maxtrea bänk", notes: sessionNote, exercises: [bench, pb("Incline dumbbell press", 10), pb("Chest-supported row", 10), pb("Lateral raise", 12), pb("Cable triceps pushdown", 12)] },
        { title: "Startvecka — maxtrea marklyft", notes: sessionNote, exercises: [pull, pb("Bulgarian split squat", 8, "Per ben. Vila 60–90 sekunder. Två reps kvar i varje set."), pb("Lat pulldown", 10), pb("Incline dumbbell curl", 12)] },
        ...(days === 4 ? [{ title: "Startvecka — powerbuilding överkropp", notes: "Inga maxförsök i dag. Två reps kvar i varje set.", exercises: [pb("Overhead press", 8), pb("Weighted chin-up", 8), pb("Cable chest fly", 12), pb("Face pull", 12), pb("Skull crusher", 12)] }] : []),
      ];
  return [{
    week_index: 1,
    kind: "working",
    label: "Startvecka",
    notes: "Startvecka: en maximal trea på RPE 10 i knäböj, bänk och marklyft, filmad för teknikbedömning. Skicka filmerna till coachen. Övriga övningar görs med två reps kvar.",
    sessions: assignWeekdays(sessions),
  }];
}

export const STRENGTH_TEMPLATES: StrengthTemplate[] = [
  {
    id: "standard-pl",
    name: "Standard powerlifting",
    short: "Balanced SBD — 3–6 days / 3 weeks + optional deload",
    goal: "Balanced squat / bench / deadlift block. Each lift trained 2× per week at 4 days.",
    weeks: 4,
    daysPerWeek: 4,
    minDays: 3,
    maxDays: 6,
    inspiration: "Effort set by RPE (reps left in the tank) + priority on the competition lifts",
    buildWeeks: standardPowerlifting,
  },
  {
    id: "squat-focus",
    name: "Squat focus",
    short: "3× squat/week — 3–6 days / 3 weeks + optional deload",
    goal: "Bring up the squat with high-frequency technical work + volume block.",
    weeks: 4,
    daysPerWeek: 4,
    minDays: 3,
    maxDays: 6,
    inspiration: "Frequent squat practice for technique + effort set by RPE",
    buildWeeks: squatFocus,
  },
  {
    id: "bench-focus",
    name: "Bench focus",
    short: "3× bench/week — 3–6 days / 3 weeks + optional deload",
    goal: "Bring up the bench with variation, hypertrophy, and technique days.",
    weeks: 4,
    daysPerWeek: 4,
    minDays: 3,
    maxDays: 6,
    inspiration: "Muscle-building volume + effort set by RPE",
    buildWeeks: benchFocus,
  },
  {
    id: "deadlift-focus",
    name: "Deadlift focus",
    short: "2× pull + posterior — 3–6 days / 3 weeks + optional deload",
    goal: "Bring up the deadlift — deficit for the floor, block pull for lockout, RDL volume.",
    weeks: 4,
    daysPerWeek: 4,
    minDays: 3,
    maxDays: 6,
    inspiration: "Technique-focused pulling + effort set by RPE",
    buildWeeks: deadliftFocus,
  },
  {
    id: "bench-only",
    name: "Bench only + accessories",
    short: "3× bench + assistance — 3–6 days / 3 weeks + optional deload",
    goal: "Full bench specialization. Every session serves the press.",
    weeks: 4,
    daysPerWeek: 3,
    minDays: 3,
    maxDays: 6,
    inspiration: "Bench-focused muscle building + effort set by RPE",
    buildWeeks: benchOnlyAccessories,
  },
  {
    id: "athletic-power",
    name: "Athletic / power",
    short: "Power cleans + jumps — 2–4 days / 3 weeks + optional deload",
    goal: "Explosive full-body power for sport and general fitness: cleans, jumps, throws, unilateral strength. Coexists with running or practice.",
    weeks: 4,
    daysPerWeek: 3,
    minDays: 2,
    maxDays: 4,
    inspiration: "Explosive, sport-specific power work + effort set by RPE",
    buildWeeks: athleticPower,
  },
  {
    id: "full-body-50", name: "Helkropp — 2 dagar, ca 50 min",
    short: "5 övningar och 12 arbetsset per pass — 3 veckor + valfri avlastning",
    goal: "Två effektiva helkroppspass för styrka och muskelmassa. Ben, press och drag i båda passen. Cirka 50 minuter inklusive uppvärmning vid angiven vila; separat flow ingår inte. Avlastning läggs bara till om coachen väljer det.",
    weeks: 4, daysPerWeek: 2, minDays: 2, maxDays: 2,
    inspiration: "Flerledsövningar, RPE 7–8 och begränsad volym. Inga set till failure.",
    buildWeeks: fullBody50, skipVolumeFloors: true, sessionSetBudget: 12,
  },
  {
    id: "runner-strength",
    name: "Styrka för löpare",
    short: "Tungt + explosivt + prehab — 2 dagar / 3 veckor + valfri avlastning",
    goal: "Styrka som komplement till löpning: tung styrka med få reps och plyometri för löpekonomi, prehab för vader, skenben, höft och ljumske. Låg volym så att löpningen går först.",
    weeks: 4,
    daysPerWeek: 2,
    minDays: 2,
    maxDays: 2,
    inspiration: "Støren 2008, Beattie 2014, Blagrove 2018 (löpekonomi) · Lauersen 2014 (skadeprevention)",
    buildWeeks: runnerStrength,
    skipVolumeFloors: true,
  },
  {
    id: "start-week",
    name: "Startvecka — filmade maxtreor",
    short: "Maxtrea i böj, bänk och mark + powerbuilding — 2–4 dagar / 1 vecka",
    goal: "Coachvald första vecka när atleten börjar coachas, även utan planerad tävling: en maximal trea på RPE 10 i varje tävlingslyft, filmad för teknikbedömning, plus måttligt med powerbuilding (3 × 8–12). Treorna lämnas orörda av push, svagpunkter, setprotokoll och volymjusteringar.",
    weeks: 1,
    daysPerWeek: 3,
    minDays: 2,
    maxDays: 4,
    inspiration: "Teknikbedömning på film och en första referens för nästa block. En vecka visar inte volymtolerans.",
    buildWeeks: startWeek,
    skipVolumeFloors: true,
    fixedPrescription: true,
  },
  {
    id: "volume-bench",
    name: "Volymblock bänk",
    short: "21 pass bänk — fast procent, toppset och maxning / 6–7 veckor",
    goal: "Fast dos för bänken: del 1 (pass 1–10) lätt procent med mycket mängd, del 2 (pass 11–20) stegrande toppset och maxning i pass 21. Passen görs i ordning och hoppas aldrig över. Ingen avlastningsvecka.",
    weeks: 6,
    daysPerWeek: 3,
    minDays: 3,
    maxDays: 4,
    inspiration: "Procentstyrd volymcykel för bänk. Coachen väljer schema, setdos och tillval.",
    buildWeeks: () => buildVolumeBenchWeeks(),
    skipVolumeFloors: true,
    fixedPrescription: true,
  },
  {
    id: "peak-3w",
    name: "Tävlingsförberedelse D0 (2–6 veckor)",
    short: "Tävlingsförberedelse — 2–6 dagar / 2–6 veckor",
    goal:
      "Tävlingsförankrad förberedelse med volym från tre senaste arbetsveckorna, stegtaper och lyftspecifika sista pass. Coachvald period på 14–42 dagar och 2–6 dagar/vecka.",
    weeks: 3,
    daysPerWeek: 3,
    minDays: 2,
    maxDays: 6,
    inspiration: "Pritchard 2015 (maximal styrka) · styrkelyftares rapporterade taper-praktik; exakt kurva är coachförslag",
    buildWeeks: (d: number) => buildPeakingWeeks(d, null),
    buildFromHistory: (d: number, summary: PeakSummary, opts?: { openers?: boolean; weeks?: number }) =>
      buildPeakingWeeks(d, summary, opts),
    skipVolumeFloors: true,
  },
];

export function getTemplate(id: string): StrengthTemplate | undefined {
  return STRENGTH_TEMPLATES.find((t) => t.id === id);
}
