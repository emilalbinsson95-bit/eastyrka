import { describe, expect, it } from "vitest";
import { builderTargetMet } from "./builderExercises";
import { timedRange, timedTarget, timedWeeklyVolume } from "./timedExercises";

describe("hold progression in seconds", () => {
  it("adds seconds at the same weight until the top of the range", () => {
    const t = timedTarget([{ weight_kg: 40, reps: 30 }, { weight_kg: 40, reps: 25 }, { weight_kg: 40, reps: 25 }], 20, 40, 5, 3);
    expect(t).toMatchObject({ kind: "add-reps", weightKg: 40, totalReps: 95 });
  });
  it("adds weight and restarts at the bottom when every set hits the top", () => {
    const t = timedTarget([{ weight_kg: 40, reps: 40 }, { weight_kg: 40, reps: 40 }, { weight_kg: 40, reps: 41 }], 20, 40, 5, 3);
    expect(t).toMatchObject({ kind: "add-weight", weightKg: 45, repsPerSet: 20 });
    expect(builderTargetMet(t, [{ weight_kg: 45, reps: 20 }, { weight_kg: 45, reps: 22 }, { weight_kg: 45, reps: 20 }], 3)).toBe(true);
  });
  it("bodyweight planks progress in seconds only", () => {
    expect(timedTarget([{ weight_kg: 0, reps: 30 }, { weight_kg: 0, reps: 30 }], 30, 60, 5, 2)).toMatchObject({ kind: "add-reps", totalReps: 70 });
  });
  it("defaults the range to target + 15 s", () => {
    expect(timedRange(30, null)).toEqual({ min: 30, max: 45 });
  });
  it("weekly volume is seconds and weight × seconds", () => {
    const v = timedWeeklyVolume([{ date: "2026-11-23", reps: 30, weight_kg: 80 }, { date: "2026-11-24", reps: 30, weight_kg: 0 }], () => "v48");
    expect(v).toEqual([{ week: "v48", sets: 2, seconds: 60, kgSeconds: 2400 }]);
  });
});
