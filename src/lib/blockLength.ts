import type { TemplateExercise, TemplateWeek } from "@/lib/strengthTemplates";

export const MIN_WORKING_WEEKS = 1;
export const MAX_WORKING_WEEKS = 12;

/** Generation default: keep the working wave; a deload is always coach opt-in. */
export function templateShape(weeks: TemplateWeek[]): { workingWeeks: number; deload: boolean } {
  const working = weeks.filter((w) => w.kind !== "deload").length;
  return { workingWeeks: Math.max(1, working), deload: false };
}

/**
 * Resize a template to the coach's chosen length. Blocks longer than the
 * template stretch its progression over every working week (first week =
 * template week 1, last week = its hardest week), so nothing restarts and
 * effort never climbs past the template. Shorter blocks keep the first weeks.
 * The deload is the template's own deload week, added last only when the
 * coach wants it.
 */
export function resizeTemplateWeeks(weeks: TemplateWeek[], workingWeeks: number, deload: boolean): TemplateWeek[] {
  const working = weeks.filter((w) => w.kind !== "deload");
  if (working.length === 0) return weeks;
  const n = Math.max(MIN_WORKING_WEEKS, Math.min(MAX_WORKING_WEEKS, Math.round(workingWeeks)));
  const m = working.length;
  const out: TemplateWeek[] = Array.from({ length: n }, (_, i) => {
    if (n <= m) return { ...structuredClone(working[i]!), week_index: i + 1 };
    const p = (i * (m - 1)) / (n - 1);
    return { ...stretchedWeek(working[Math.floor(p)]!, working[Math.ceil(p)]!, p - Math.floor(p)), week_index: i + 1 };
  }).map((w, i) => (n > m ? { ...w, label: /\d+$/.test(w.label) ? w.label.replace(/\d+$/, String(i + 1)) : w.label } : w));
  const deloadWeek = weeks.find((w) => w.kind === "deload");
  if (deload) {
    const base = deloadWeek ? structuredClone(deloadWeek) : lightWeek(working[working.length - 1]);
    out.push({ ...base, week_index: n + 1 });
  }
  return out;
}

/** Fallback deload when a template has none: one set fewer and RPE −1.5 on everything. */
function lightWeek(w: TemplateWeek): TemplateWeek {
  const copy = structuredClone(w);
  return {
    ...copy,
    kind: "deload",
    label: "Avlastning",
    sessions: copy.sessions.map((s) => ({
      ...s,
      exercises: s.exercises.map((e) => ({
        ...e,
        target_sets: Math.max(1, e.target_sets - 1),
        ...(typeof e.target_rpe === "number" ? { target_rpe: Math.max(5, e.target_rpe - 1.5) } : {}),
      })),
    })),
  };
}

const half = (n: number) => Math.round(n * 2) / 2;

/** A week between two template weeks: sets, reps and effort move t of the way from lo to hi. */
function stretchedWeek(lo: TemplateWeek, hi: TemplateWeek, t: number): TemplateWeek {
  const near = structuredClone(t < 0.5 ? lo : hi);
  const lerp = (a: number, b: number) => a + (b - a) * t;
  const same = (a: TemplateExercise, b: TemplateExercise | undefined) => b && a.exercise === b.exercise && (a.variation ?? "") === (b.variation ?? "");
  return {
    ...near,
    sessions: near.sessions.map((s, si) => ({
      ...s,
      exercises: s.exercises.map((e, ei) => {
        const a = lo.sessions[si]?.exercises[ei];
        const b = hi.sessions[si]?.exercises[ei];
        // Only blend rows that are the same exercise in both weeks.
        if (!a || !b || !same(e, a) || !same(e, b)) return e;
        return {
          ...e,
          target_sets: Math.max(1, Math.round(lerp(a.target_sets, b.target_sets))),
          target_reps: Math.max(1, Math.round(lerp(a.target_reps, b.target_reps))),
          ...(a.target_rpe != null && b.target_rpe != null ? { target_rpe: half(lerp(a.target_rpe, b.target_rpe)) } : {}),
          ...(a.target_rir != null && b.target_rir != null ? { target_rir: half(lerp(a.target_rir, b.target_rir)) } : {}),
        };
      }),
    })),
  };
}
