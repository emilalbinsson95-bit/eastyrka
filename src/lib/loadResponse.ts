// Coach signal: how the athlete's strength answers the training load. Load of
// the last 14 days is set against the 28 days before, and each competition
// lift's measured e1RM over the same two windows. Daily form only supports the
// reading, because athletes often answer it the same every day. Informs only —
// nothing in the plan changes from it.
import { addDays, format } from "date-fns";
import { chartExerciseKey, chartMeasurements, type ChartLog } from "./chartMetrics";
import { dailyE1RM } from "./eakoefficient";
import { compLiftKey, isCompLift } from "./liftIdentity";
import { setLoad } from "./strengthLoad";

export const RESPONSE_LOAD_HIGH = 1.2;
/** Smaller e1RM changes are inside what a half-point RPE error explains. */
export const RESPONSE_STRENGTH_PCT = 2;
export const RESPONSE_FORM_POINTS = 1;

export type ResponseVerdict = "insufficient" | "tooHard" | "dropWithoutLoad" | "tolerating" | "responding" | "steady";
export interface LiftResponse { key: string; lift: "squat" | "bench" | "deadlift"; exercise: string; changePct: number; recentSessions: number; earlierSessions: number }
export interface LoadResponse {
  verdict: ResponseVerdict;
  loadRatio: number | null;
  lifts: LiftResponse[];
  /** Recent daily form minus the athlete's own normal; null without enough answers. */
  formChange: number | null;
  formSupports: boolean;
}

export type DeloadLevel = "insufficient" | "recommended" | "lighter" | "recovery" | "notNow";

/**
 * A deload needs more than an expensive week: measured strength must also be
 * down. Ask for a full lighter week only with a repeated drop, drops in more
 * than one lift, or worse daily form. One thin reading suggests a lighter next
 * session instead. This is decision support; it never changes the plan.
 */
export function deloadAdvice(r: LoadResponse): DeloadLevel {
  if (r.verdict === "insufficient") return "insufficient";
  if (r.verdict === "dropWithoutLoad") return "recovery";
  if (r.verdict !== "tooHard") return "notNow";
  const down = r.lifts.filter((l) => l.changePct <= -RESPONSE_STRENGTH_PCT);
  const repeatedDrop = down.some((l) => l.recentSessions >= 2);
  return r.formSupports || down.length >= 2 || repeatedDrop ? "recommended" : "lighter";
}

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function loadResponse(
  logs: ChartLog[],
  readiness: { date: string; daily_form: number | null }[],
  anchor: Date = new Date(),
): LoadResponse {
  const recentFrom = iso(addDays(anchor, -13));
  const earlierFrom = iso(addDays(anchor, -41));
  const today = iso(anchor);
  const inRecent = (d: string) => d >= recentFrom && d <= today;
  const inEarlier = (d: string) => d >= earlierFrom && d < recentFrom;

  let recentPts = 0, earlierPts = 0;
  for (const l of logs) {
    if (l.is_warmup_reference || l.is_technique) continue;
    if (inRecent(l.date)) recentPts += setLoad(l).points;
    else if (inEarlier(l.date)) earlierPts += setLoad(l).points;
  }
  const usualWeek = earlierPts / 4;
  const loadRatio = usualWeek >= 5 ? recentPts / 2 / usualWeek : null;

  const groups = new Map<string, { exercise: string; recent: number[]; earlier: number[] }>();
  for (const m of chartMeasurements(logs.filter((l) => isCompLift(l.exercise, l.variation)))) {
    const e1 = dailyE1RM(m);
    if (!(e1 > 0)) continue;
    const key = chartExerciseKey(m.exercise, m.variation);
    const g = groups.get(key) ?? { exercise: m.exercise, recent: [], earlier: [] };
    if (inRecent(m.date)) g.recent.push(e1);
    else if (inEarlier(m.date)) g.earlier.push(e1);
    groups.set(key, g);
  }
  const lifts: LiftResponse[] = [];
  for (const [key, g] of groups) {
    const lift = compLiftKey(g.exercise);
    if (!lift || g.recent.length < 1 || g.earlier.length < 2) continue;
    lifts.push({ key, lift, exercise: g.exercise, changePct: (mean(g.recent) / mean(g.earlier) - 1) * 100, recentSessions: g.recent.length, earlierSessions: g.earlier.length });
  }

  const weekAgo = iso(addDays(anchor, -6));
  const monthAgo = iso(addDays(anchor, -34));
  const form = readiness.filter((r) => r.daily_form != null);
  const recentForm = form.filter((r) => r.date >= weekAgo && r.date <= today).map((r) => Number(r.daily_form));
  const usualForm = form.filter((r) => r.date >= monthAgo && r.date < weekAgo).map((r) => Number(r.daily_form));
  const formChange = recentForm.length >= 3 && usualForm.length >= 7 ? mean(recentForm) - mean(usualForm) : null;
  const formSupports = formChange != null && formChange <= -RESPONSE_FORM_POINTS;

  const down = lifts.filter((l) => l.changePct <= -RESPONSE_STRENGTH_PCT).length;
  const up = lifts.filter((l) => l.changePct >= RESPONSE_STRENGTH_PCT).length;
  let verdict: ResponseVerdict;
  if (loadRatio == null || lifts.length === 0) verdict = "insufficient";
  else if (loadRatio > RESPONSE_LOAD_HIGH && down >= 1 && up === 0) verdict = "tooHard";
  else if (loadRatio <= RESPONSE_LOAD_HIGH && up === 0 && (down >= 2 || (down === 1 && lifts.length === 1))) verdict = "dropWithoutLoad";
  else if (loadRatio > RESPONSE_LOAD_HIGH && down === 0) verdict = "tolerating";
  else if (up >= 1 && down === 0) verdict = "responding";
  else verdict = "steady";
  return { verdict, loadRatio, lifts, formChange, formSupports };
}
