// Overload options — coach-selectable modifiers applied on top of a generated
// strength template (after individualisation, before the plan is written).
//
// Four levers, all optional:
//  1. Heavy over-warm singles (RPE 8) before working sets — neural familiarity
//     with heavier bar speeds without adding meaningful fatigue.
//  2. Commit to one deadlift stance — stop splitting main-stance adaptations;
//     the second pull of the week becomes a secondary builder (deficit / RDL).
//  3. Structured wave loading — replace flat weekly prescriptions with a wave
//     stretched across every working week, ending on the hardest step.
//  4. Reduce weekly bench redundancy — consolidate bench work into at most
//     three clearly differentiated days instead of four semi-heavy ones.

import type { TemplateExercise, TemplateSession, TemplateWeek } from "./strengthTemplates";
import { resolveVariantExercise } from "./exerciseVariants";
import { pctOf1RM } from "./intensity";
import { compLiftKey, isCompLift } from "./liftIdentity";

export type DeadliftStance = "keep" | "conventional" | "sumo";

export interface OverloadOptions {
  overWarmSingles: boolean;
  deadliftStance: DeadliftStance;
  waveLoading: boolean;
  benchConsolidation: boolean;
}

export const DEFAULT_OVERLOAD: OverloadOptions = {
  overWarmSingles: false,
  deadliftStance: "keep",
  waveLoading: false,
  benchConsolidation: false,
};

export function overloadTouched(o: OverloadOptions): boolean {
  return (
    o.overWarmSingles || o.waveLoading || o.benchConsolidation || o.deadliftStance !== "keep"
  );
}

// ---------- lift identification ----------

type MainLift = "squat" | "bench" | "deadlift";

const OVER_WARM_VARIATION = "Over-warm single";

function text(e: Pick<TemplateExercise, "exercise" | "variation">): string {
  return `${e.exercise} ${e.variation ?? ""}`.toLowerCase();
}

/** Competition-style main lift, i.e. the barbell movement itself — not a variation. */
export function mainLift(e: Pick<TemplateExercise, "exercise" | "variation">): MainLift | null {
  return compLiftKey(e.exercise);
}

/** Any bench-pattern pressing work that competes for weekly bench volume. */
function isBenchWork(e: TemplateExercise): boolean {
  return /bench press|close.?grip bench|spoto|board press|pin press|floor press|larsen/.test(
    text(e),
  );
}

function isDeadliftPattern(e: TemplateExercise): boolean {
  return /deadlift|block pull|rack pull|deficit/.test(text(e));
}

function isDeloadWeek(w: TemplateWeek): boolean {
  return w.kind === "deload" || w.kind === "taper";
}

function mapSessions(
  week: TemplateWeek,
  fn: (s: TemplateSession) => TemplateSession,
): TemplateWeek {
  return { ...week, sessions: week.sessions.map(fn) };
}

function appendNote(existing: string | undefined, add: string): string {
  return existing ? `${existing} ${add}` : add;
}

/** Stance/grip labels describe how the same lift is performed — they never
 * make it a different exercise for load purposes. */
const STANCE_GRIP_LABEL = /^(competition stance|conventional stance|sumo stance|competition grip & pause)$/i;
const normVariation = (v?: string | null) => {
  const t = (v ?? "").trim();
  return STANCE_GRIP_LABEL.test(t) ? "" : t.toLowerCase();
};
const normExercise = (name: string) => compLiftKey(name) ?? name.trim().toLowerCase();

/** Preserve an exercise's own load estimate when effort/reps change; never
 * transfer kilos to a different exercise or stance. */
function reconcileLoad(before: TemplateExercise, after: TemplateExercise): TemplateExercise {
  const original = resolveVariantExercise(before.exercise, before.variation);
  const next = resolveVariantExercise(after.exercise, after.variation);
  const sameExercise =
    normExercise(original.exercise) === normExercise(next.exercise) &&
    normVariation(original.variation) === normVariation(next.variation);
  if (!sameExercise) {
    return { ...after, target_weight_kg: undefined };
  }
  const effort = (e: TemplateExercise) => e.intensity_metric === "rir" ? 10 - (e.target_rir ?? 3) : e.target_rpe;
  const oldRpe = effort(before);
  const newRpe = effort(after);
  if (before.target_reps === after.target_reps && oldRpe === newRpe) return after;
  if (!before.target_weight_kg || oldRpe == null || newRpe == null || before.target_reps > 12 || after.target_reps > 12) {
    return { ...after, target_weight_kg: undefined };
  }
  const from = pctOf1RM(oldRpe, before.target_reps);
  const to = pctOf1RM(newRpe, after.target_reps);
  return { ...after, target_weight_kg: from && to ? Math.round(before.target_weight_kg * to / from / 2.5) * 2.5 : undefined };
}

// ---------- 1. over-warm singles ----------

function withOverWarmSingles(week: TemplateWeek): TemplateWeek {
  if (isDeloadWeek(week)) return week;
  return mapSessions(week, (s) => {
    const idx = s.exercises.findIndex(
      (e) =>
        mainLift(e) !== null &&
        e.target_reps >= 2 &&
        (e.variation ?? "") !== OVER_WARM_VARIATION &&
        !/touch.?and.?go|tempo|pause squat|high.?bar/i.test(e.variation ?? ""),
    );
    if (idx === -1) return s;
    const target = s.exercises[idx];
    const single: TemplateExercise = {
      exercise: target.exercise,
      variation: OVER_WARM_VARIATION,
      target_sets: 1,
      target_reps: 1,
      target_rpe: 8,
      intensity_metric: "rpe",
      notes:
        "Work up to one clean single @ RPE 8 (~90–92%) before the working sets. Stop the ramp if bar speed or technique drops — this is neural practice, not a max.",
    };
    const exercises = [...s.exercises];
    exercises.splice(idx, 0, single);
    return { ...s, exercises };
  });
}

// ---------- 2. commit to one deadlift stance ----------

const STANCE_LABEL: Record<Exclude<DeadliftStance, "keep">, string> = {
  conventional: "Conventional stance",
  sumo: "Sumo stance",
};

function withStanceCommitment(week: TemplateWeek, stance: Exclude<DeadliftStance, "keep">): TemplateWeek {
  const label = STANCE_LABEL[stance];
  let mainPullSeen = 0;
  const sessions = week.sessions.map((s) => {
    const exercises = s.exercises.map((e) => {
      if (mainLift(e) === "deadlift") {
        mainPullSeen += 1;
        if (mainPullSeen === 1) {
          return reconcileLoad(e, { ...e, variation: label });
        }
        // Secondary pull becomes a builder instead of a second main-stance session.
        return reconcileLoad(e, {
          ...e,
          exercise: "Romanian deadlift",
          variation: label,
          target_reps: Math.max(6, e.target_reps + 3),
          target_rpe: e.target_rpe != null ? Math.max(6, e.target_rpe - 0.5) : e.target_rpe,
          lengthened_partials: true,
          notes:
            "Secondary builder — stance committed, so this trains the pull without a second heavy main-stance session.",
        });
      }
      if (isDeadliftPattern(e) && /deficit|block pull|rack pull/i.test(text(e))) {
        return reconcileLoad(e, { ...e, variation: e.variation ? `${e.variation} · ${label}` : label });
      }
      return e;
    });
    return { ...s, exercises };
  });
  return {
    ...week,
    notes: appendNote(
      week.notes,
      `Stance committed: ${label.toLowerCase()} for the whole block (8–12 weeks recommended). Secondary pulls are RDL / deficit, not the other stance.`,
    ),
    sessions,
  };
}

// ---------- 3. structured wave loading ----------

interface WaveStep {
  reps: number;
  deadliftReps: number;
  rpe: number;
  pct: string;
}

const WAVE: WaveStep[] = [
  { reps: 5, deadliftReps: 4, rpe: 7, pct: "79–81%" },
  { reps: 4, deadliftReps: 3, rpe: 8, pct: "84–86%" },
  { reps: 3, deadliftReps: 2, rpe: 8.5, pct: "88–91%" },
];

/** Interpolate the original three-step wave over the coach's whole block. */
export function waveStep(workingIndex: number, workingTotal: number): WaveStep {
  const first = WAVE[0]!;
  const last = WAVE[WAVE.length - 1]!;
  if (workingTotal <= 1) return first;
  const t = Math.max(0, Math.min(1, workingIndex / (workingTotal - 1)));
  const lerp = (from: number, to: number) => from + (to - from) * t;
  return {
    reps: Math.round(lerp(first.reps, last.reps)),
    deadliftReps: Math.round(lerp(first.deadliftReps, last.deadliftReps)),
    rpe: Math.round(lerp(first.rpe, last.rpe) * 2) / 2,
    pct: `${Math.round(lerp(79, 88))}–${Math.round(lerp(81, 91))}%`,
  };
}

/** RPE removed in ramp-in weeks (mirrors applyAdjustments). */
const RAMP_RPE_CUT = 1;

function waveSlot(sessionIndex: number, e: { exercise: string; variation?: string }): string {
  return `${sessionIndex}|${e.exercise}|${e.variation ?? ""}`;
}

/**
 * The wave replaces the template's own week-to-week RPE ramp. The coach's
 * deviation is measured once, on the first working week (its RPE minus the
 * wave's week-1 RPE), and carried through the wave. Adding the step offset to
 * an already ramped week would count the progression twice (RPE 9–10).
 */
function withWaveLoading(
  week: TemplateWeek,
  workingIndex: number,
  workingTotal: number,
  intensityOffset: number,
  firstWeekRpe: Map<string, number>,
  rampCut = 0,
): TemplateWeek {
  const step = waveStep(workingIndex, workingTotal);
  const sessions = week.sessions.map((s, si) => ({
    ...s,
    exercises: s.exercises.map((e) => {
      const lift = mainLift(e);
      if (!lift) return e;
      // Only true competition-lift entries — never pause/tempo/high-bar/
      // touch-and-go variants or over-warm singles.
      if (!isCompLift(e.exercise, e.variation)) return e;
      if ((e.variation ?? "") === OVER_WARM_VARIATION) return e;
      // Leave dedicated hypertrophy prescriptions (8+ reps) alone.
      if (e.target_reps > 6) return e;
      const reps = lift === "deadlift" ? step.deadliftReps : step.reps;
      const firstRpe = firstWeekRpe.get(waveSlot(si, e)) ?? WAVE[0].rpe;
      const deviation = firstRpe - WAVE[0].rpe;
      const rpe = Math.max(5, Math.min(10, step.rpe + deviation + intensityOffset - rampCut));
      return reconcileLoad(e, {
        ...e,
        target_reps: reps,
        target_rpe: rpe,
        target_rir: undefined,
        intensity_metric: "rpe" as const,
        notes: appendNote(e.notes, `Wave week ${workingIndex + 1}: ${reps} reps @ RPE ${rpe}.`),
      });
    }),
  }));
  const out = { ...week, sessions };
  return {
    ...out,
    label: `${out.label} · Wave ${workingIndex + 1}`,
    notes: appendNote(
      out.notes,
      `Wave loading week ${workingIndex + 1}/${workingTotal} — main lifts ${step.reps}s @ ~${step.pct} (RPE ${step.rpe}).`,
    ),
  };
}

// ---------- 4. bench consolidation ----------

type BenchRole = "heavy" | "volume" | "triceps";

function benchRoleTitle(role: BenchRole): string {
  return role === "heavy"
    ? "Heavy competition pause"
    : role === "volume"
      ? "Hypertrophy / volume"
      : "Close-grip / triceps";
}

function shapeBench(e: TemplateExercise, role: BenchRole): TemplateExercise {
  if (role === "heavy") {
    return reconcileLoad(e, {
      ...e,
      exercise: "Bench press",
      variation: "Competition grip & pause",
      notes: appendNote(e.notes, "Tävlingspaus och kontrollerad teknik. Håll föreskriven RPE — inget maxförsök."),
    });
  }
  if (role === "volume") {
    return reconcileLoad(e, {
      ...e,
      exercise: "Bench press",
      variation: "Touch-and-go",
      target_reps: Math.max(8, e.target_reps),
      target_rpe: e.target_rpe != null ? Math.max(6, Math.min(e.target_rpe, 8) - 1) : 7,
      intensity_metric: "rpe",
      target_rir: undefined,
      notes: appendNote(e.notes, "Hypertrophy day — reps and control, not load."),
    });
  }
  return reconcileLoad(e, {
    ...e,
    exercise: "Close-grip bench",
    variation: undefined,
    target_reps: Math.max(6, e.target_reps),
    target_rpe: e.target_rpe != null ? Math.max(6, Math.min(e.target_rpe, 8.5) - 0.5) : 7.5,
    intensity_metric: "rpe",
    target_rir: undefined,
    notes: appendNote(e.notes, "Triceps / lockout secondary — differentiated from the heavy day."),
  });
}

function withBenchConsolidation(week: TemplateWeek): TemplateWeek {
  const benchDayIdx = week.sessions
    .map((s, i) => (s.exercises.some(isBenchWork) ? i : -1))
    .filter((i) => i !== -1);
  if (benchDayIdx.length <= 1) return week;

  const roles: BenchRole[] = ["heavy", "volume", "triceps"];
  const roleByDay = new Map<number, BenchRole>();
  benchDayIdx.slice(0, 3).forEach((dayIdx, i) => roleByDay.set(dayIdx, roles[i]));
  const droppedDays = benchDayIdx.slice(3);

  let foldedSets = 0;
  let sessions = week.sessions.map((s, i) => {
    if (!droppedDays.includes(i)) return s;
    const kept: TemplateExercise[] = [];
    for (const e of s.exercises) {
      if (isBenchWork(e)) {
        foldedSets += e.target_sets;
        continue;
      }
      kept.push(e);
    }
    return {
      ...s,
      notes: appendNote(s.notes, "Bench volume moved to the dedicated bench days."),
      exercises: kept,
    };
  });

  sessions = sessions.map((s, i) => {
    const role = roleByDay.get(i);
    if (!role) return s;
    let shapedFirst = false;
    const exercises = s.exercises.map((e) => {
      if (!isBenchWork(e)) return e;
      if (shapedFirst) return e;
      shapedFirst = true;
      const withRole = shapeBench(e, role);
      if (role === "volume" && foldedSets > 0) {
        const add = Math.min(2, Math.ceil(foldedSets / 2));
        foldedSets = 0;
        return { ...withRole, target_sets: Math.min(6, withRole.target_sets + add) };
      }
      return withRole;
    });
    return {
      ...s,
      title: `${s.title} — bench: ${benchRoleTitle(role)}`,
      exercises,
    };
  });

  return {
    ...week,
    notes: appendNote(
      week.notes,
      `Bench consolidated into ${Math.min(3, benchDayIdx.length)} differentiated day(s): heavy comp pause, hypertrophy volume, close-grip secondary.`,
    ),
    sessions,
  };
}

// ---------- public API ----------

/**
 * `rampWeeks`: working weeks that already carry the ramp-in −1 RPE. That cut is
 * removed before measuring the coach's deviation, and only re-applied to those
 * weeks, so a lighter first week never lowers the whole wave.
 */
export function applyOverload(weeks: TemplateWeek[], o: OverloadOptions, intensityOffset = 0, rampWeeks = 0): TemplateWeek[] {
  if (!overloadTouched(o)) return weeks;
  let workingIndex = 0;
  const workingTotal = weeks.filter((w) => !isDeloadWeek(w)).length;
  const firstWeekRpe = new Map<string, number>();
  return weeks.map((week) => {
    let w = week;
    const deload = isDeloadWeek(w);
    if (o.deadliftStance !== "keep") w = withStanceCommitment(w, o.deadliftStance);
    if (o.benchConsolidation) w = withBenchConsolidation(w);
    if (o.waveLoading && !deload) {
      if (workingIndex === 0) {
        w.sessions.forEach((s, si) =>
          s.exercises.forEach((e) => {
            if (e.target_rpe != null && !firstWeekRpe.has(waveSlot(si, e))) firstWeekRpe.set(waveSlot(si, e), e.target_rpe + (rampWeeks > 0 ? RAMP_RPE_CUT : 0));
          }),
        );
      }
      w = withWaveLoading(w, workingIndex, workingTotal, intensityOffset, firstWeekRpe, workingIndex < rampWeeks ? RAMP_RPE_CUT : 0);
      workingIndex += 1;
    }
    if (o.overWarmSingles) w = withOverWarmSingles(w);
    return w;
  });
}

/** Human-readable summary lines for the mesocycle notes / preview. */
export function overloadSummary(o: OverloadOptions): string[] {
  const out: string[] = [];
  if (o.overWarmSingles)
    out.push("Tung singel @ RPE 8 (~90–92 %) före arbetsseten på huvudlyften — dagens mätset för EAk");
  if (o.deadliftStance !== "keep")
    out.push(
      `Deadlift stance committed to ${o.deadliftStance} — second pull becomes RDL / deficit`,
    );
  if (o.waveLoading) out.push("Vågladdning över alla arbetsveckor: 5/4 reps @ RPE 7 → 3/2 @ RPE 8,5, tyngst sista veckan");
  if (o.benchConsolidation)
    out.push("Bänken samlad i tungt pausbänkpass, volympass och smalt grepp");
  return out;
}
