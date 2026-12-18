import { describe, expect, it } from "vitest";
import { attemptOrderWarning, attemptsFromOpener, meetResult, parseAttempts, resolveAttemptPlan, warmupLadder } from "./competitionDay";
import { fillSuggestedLoads } from "./blockFinish";
import type { TemplateWeek } from "./strengthTemplates";

describe("competition day", () => {
  it("uses Mattis's actual approved kilos, not estimated maxima or failed attempts", () => {
    const result = meetResult(parseAttempts({ squat: [{ kg: 220, success: true }, { kg: 225, success: false }], bench: [{ kg: 132.5, success: true }], deadlift: [{ kg: 230, success: true }] }));
    expect(result.best).toEqual({ squat: 220, bench: 132.5, deadlift: 230 });
    expect(result.total).toBe(582.5);
  });
  it("rejects zero, negative, nonfinite and out-of-range kilos and a fourth attempt", () => {
    expect(meetResult({ squat: [{ kg: 0, success: true }, { kg: -20, success: true }, { kg: 601, success: true }, { kg: 220, success: true }], bench: [{ kg: NaN, success: true }, { kg: Infinity, success: true }] }).best).toEqual({ squat: null, bench: null, deadlift: null });
  });
  it("new suggested loads use lower competition baselines without rewriting the input plan", () => {
    const weeks: TemplateWeek[] = [{ week_index: 1, kind: "working", label: "1", sessions: [{ day_of_week: 1, title: "A", exercises: [
      { exercise: "Bench press", target_sets: 1, target_reps: 1, target_rpe: 10, intensity_metric: "rpe" },
      { exercise: "Sumo deadlift", target_sets: 1, target_reps: 1, target_rpe: 10, intensity_metric: "rpe" },
    ] }] }];
    const before = fillSuggestedLoads(weeks, [{ exercise: "Bench Press", one_rm_kg: 145 }, { exercise: "Sumo Deadlift", one_rm_kg: 240 }], "sumo");
    const after = fillSuggestedLoads(weeks, [{ exercise: "Bench Press", one_rm_kg: 132.5 }, { exercise: "Sumo Deadlift", one_rm_kg: 230 }], "sumo");
    expect(before[0].sessions[0].exercises.map(e => e.target_weight_kg)).toEqual([145, 240]);
    expect(after[0].sessions[0].exercises.map(e => e.target_weight_kg)).toEqual([132.5, 230]);
    expect(weeks[0].sessions[0].exercises[0].target_weight_kg).toBeUndefined();
  });
  it("derives second and third attempt from the opener", () => {
    expect(attemptsFromOpener(145)).toEqual([145, 152.5, 157.5]);
    expect(attemptsFromOpener(202.5)).toEqual([202.5, 212.5, 220]);
    expect(attemptsFromOpener(null)).toEqual([null, null, null]);
  });
  it("always increases by at least 2.5 kg", () => {
    expect(attemptsFromOpener(20)).toEqual([20, 22.5, 25]);
  });
  it("keeps saved coach suggestions and fills gaps from the opener", () => {
    const plan = resolveAttemptPlan({ squat: [140, 147.5, null] }, { squat: 130, bench: 67.5 });
    expect(plan.squat).toEqual([140, 147.5, 152.5]);
    expect(plan.bench).toEqual([67.5, 70, 72.5]);
    expect(plan.deadlift).toEqual([null, null, null]);
  });
  it("builds increasing warmups below the opener", () => {
    expect(warmupLadder("squat", 202.5)).toEqual([
      { kg: 20, reps: 5 }, { kg: 80, reps: 5 }, { kg: 110, reps: 3 }, { kg: 140, reps: 2 }, { kg: 160, reps: 1 }, { kg: 180, reps: 1 }, { kg: 190, reps: 1 },
    ]);
    const light = warmupLadder("bench", 57.5);
    expect(light[0]).toEqual({ kg: 20, reps: 8 });
    expect(light.every((s, i) => s.kg < 57.5 && (i === 0 || s.kg > light[i - 1].kg))).toBe(true);
    expect(warmupLadder("deadlift", 127.5)[0]).toEqual({ kg: 60, reps: 3 });
  });
  it("warns when an attempt is lighter than the one before", () => {
    expect(attemptOrderWarning([140, 135, null])).toMatch(/Försök 2/);
    expect(attemptOrderWarning([140, 140, 145])).toBeNull();
  });
  it("totals only when all three lifts have a good attempt", () => {
    const attempts = parseAttempts({ squat: [{ kg: 140, success: true }, { kg: 147.5, success: false }], bench: [{ kg: 70, success: true }], deadlift: [{ kg: 150, success: false }] });
    expect(meetResult(attempts)).toEqual({ best: { squat: 140, bench: 70, deadlift: null }, total: null });
    attempts.deadlift = [{ kg: 150, success: true }];
    expect(meetResult(attempts).total).toBe(360);
  });
});
