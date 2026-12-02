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
});
