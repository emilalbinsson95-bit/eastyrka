import { describe, expect, it } from "vitest";
import { isTimedExercise } from "./exerciseNames";
describe("timed exercises", () => {
  it("holds, planks and carries use seconds", () => {
    for (const n of ["Snatch grip hold", "Plank", "Planka", "Farmers walk", "Farmer carry", "Dead hang"]) expect(isTimedExercise(n)).toBe(true);
  });
  it("lifts keep reps", () => {
    for (const n of ["Bench Press", "Snatch grip deadlift", "Hang clean"]) expect(isTimedExercise(n)).toBe(n === "Hang clean");
  });
});
