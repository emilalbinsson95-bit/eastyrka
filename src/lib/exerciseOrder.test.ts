import { describe, it, expect } from "vitest";
import { orderSessionExercises } from "./exerciseOrder";
import type { TemplateExercise } from "./strengthTemplates";

const ex = (exercise: string, reps: number, rpe = 8): TemplateExercise => ({ exercise, target_sets: 3, target_reps: reps, target_rpe: rpe, intensity_metric: "rpe" } as TemplateExercise);

describe("orderSessionExercises", () => {
  it("puts squat first, then deadlift, then bench, accessories after", () => {
    const out = orderSessionExercises([ex("Bench Press", 5), ex("Lat pulldown", 10), ex("Deadlift", 4), ex("Back Squat", 5)]);
    expect(out.map((e) => e.exercise)).toEqual(["Back Squat", "Deadlift", "Bench Press", "Lat pulldown"]);
  });
  it("heavy pause squat before 1.5-rep volume squat", () => {
    const out = orderSessionExercises([ex("1.5 rep squat", 5, 7), ex("Pause squat", 2, 9)]);
    expect(out.map((e) => e.exercise)).toEqual(["Pause squat", "1.5 rep squat"]);
  });
  it("keeps accessory order and treats RDL/split squat as accessories", () => {
    const out = orderSessionExercises([ex("Bulgarian split squat", 8), ex("Romanian deadlift", 8), ex("Bench Press", 5)]);
    expect(out.map((e) => e.exercise)).toEqual(["Bench Press", "Bulgarian split squat", "Romanian deadlift"]);
  });
  it("keeps a percent ladder together: ramp rows lightest first, then the top set", () => {
    const row = (pct: number, reps: number, sets: number, notes: string): TemplateExercise => ({ exercise: "Squat", variation: "Competition stance", target_sets: sets, target_reps: reps, target_pct: pct, intensity_metric: "rpe", notes } as TemplateExercise);
    const out = orderSessionExercises([
      row(50, 5, 1, "Procenttrappa · upptrappning"), row(60, 4, 1, "Procenttrappa · upptrappning"), row(67.5, 3, 1, "Procenttrappa · upptrappning"),
      row(80, 3, 5, "Procenttrappa · toppset"), ex("Bench Press", 3, 8.5), ex("Lat pulldown", 12),
    ]);
    expect(out.map((e) => e.target_pct ?? e.exercise)).toEqual([50, 60, 67.5, 80, "Bench Press", "Lat pulldown"]);
  });
  it("competition deadlift leads when the only squat is a variation", () => {
    const front = { ...ex("Front Squat", 4), target_rpe: undefined, target_pct: 62.5, notes: "Procenttrappa · lättare dag" } as TemplateExercise;
    const out = orderSessionExercises([front, { ...ex("Conventional Deadlift", 4, 7), variation: "Competition stance" }, ex("Touch-and-go bench press", 8, 6)]);
    expect(out.map((e) => e.exercise)).toEqual(["Conventional Deadlift", "Front Squat", "Touch-and-go bench press"]);
  });
  it("competition squat still goes before the deadlift", () => {
    const out = orderSessionExercises([{ ...ex("Conventional Deadlift", 4), variation: "Competition stance" }, { ...ex("Squat", 5), variation: "Competition stance" }]);
    expect(out.map((e) => e.exercise)).toEqual(["Squat", "Conventional Deadlift"]);
  });
});
