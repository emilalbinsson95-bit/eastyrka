import { describe, expect, it } from "vitest";
import { liftOutcomes, loweredWeight, reductionPatches, topWeight, type ReviewLogRow, type ReviewPlanRow } from "./publishReview";

const row = (id: string, exercise: string, kg: number | null, extra: Partial<ReviewPlanRow> = {}): ReviewPlanRow => ({ id, exercise, target_sets: 5, target_reps: 5, target_rpe: 7.5, target_weight_kg: kg, ...extra });
const log = (id: string, reps: number, kg: number, rpe: number | null, extra: Partial<ReviewLogRow> = {}): ReviewLogRow => ({ planned_exercise_id: id, reps, weight_kg: kg, rpe, ...extra });

describe("förra veckans utfall före publicering", () => {
  const prev = [row("s", "Back squat", 115, { variation: "Competition stance" }), row("p", "Back squat", 95, { variation: "Pause squat / tempo" }), row("b", "Bench press", 80)];
  it("calls a lift heavy when logged RPE is a full point over target", () => {
    const [squat] = liftOutcomes(prev, [log("s", 5, 115, 8.5), log("s", 5, 115, 8.5), log("s", 5, 115, 9)]);
    expect(squat).toMatchObject({ lift: "squat", plannedKg: 115, loggedKg: 115, loggedRpe: 8.7, rpeDiff: 1.2, verdict: "heavy" });
  });
  it("separates on target, slightly heavy, easy and not logged", () => {
    const v = (rpe: number) => liftOutcomes(prev, [log("s", 5, 115, rpe)])[0]!.verdict;
    expect([v(7.5), v(8), v(6.5)]).toEqual(["onTarget", "slightlyHeavy", "easy"]);
    expect(liftOutcomes(prev, []).map((o) => o.verdict)).toEqual(["notLogged", "notLogged"]);
  });
  it("does not call it heavy when the athlete lifted more than planned at half a point higher RPE", () => {
    expect(liftOutcomes(prev, [log("s", 5, 120, 8)])[0]!.verdict).toBe("onTarget");
    expect(liftOutcomes(prev, [log("s", 5, 120, 8.5)])[0]!.verdict).toBe("heavy");
  });
  it("counts missed reps as heavy and ignores warm-up reference sets and variants", () => {
    expect(liftOutcomes(prev, [log("s", 3, 115, 7.5)])[0]).toMatchObject({ missedReps: true, verdict: "heavy" });
    expect(liftOutcomes(prev, [log("s", 5, 60, 9, { is_warmup_reference: true }), log("p", 5, 95, 10)])[0]!.verdict).toBe("notLogged");
  });
});

describe("coachvald sänkning", () => {
  const week = [row("s", "Back squat", 127.5), row("p", "Back squat", 97.5, { variation: "Pause squat / tempo" }), row("pct", "Back squat", 100, { target_pct: 70, target_rpe: null }),
    row("push", "Back squat", 130, { push_main: true }), row("b", "Bench press", 92.5), row("acc", "Lat pulldown", 60)];
  it("lowers only the chosen lift's kg rows, rounded to the step", () => {
    expect(reductionPatches(week, "squat", 5)).toEqual([{ id: "s", from: 127.5, to: 120 }, { id: "p", from: 97.5, to: 92.5 }]);
    expect(topWeight(week, "squat")).toBe(127.5);
  });
  it("changes nothing at 0 % and never goes below one step", () => {
    expect(reductionPatches(week, "squat", 0)).toEqual([]);
    expect(loweredWeight(2.5, 7.5)).toBe(2.5);
    expect(loweredWeight(42.5, 2.5, 1.25)).toBe(41.25);
  });
});
