import { describe, it, expect } from "vitest";
import { accessoryFillRows, isAutoFillable } from "./autoFillAccessories";
const ex = (exercise: string, extra = {}) => ({ id: exercise, exercise, variation: null, target_sets: 3, target_reps: 10, target_rpe: 8, target_weight_kg: 20, ...extra });
describe("auto-fill accessories", () => {
  it("never fills main lifts or their variants", () => {
    expect(isAutoFillable(ex("Back Squat"))).toBe(false);
    expect(isAutoFillable(ex("Paused Bench Press"))).toBe(false);
    expect(isAutoFillable(ex("Conventional Deadlift"))).toBe(false);
  });
  it("fills accessories", () => {
    expect(isAutoFillable(ex("Lat Pulldown"))).toBe(true);
    expect(isAutoFillable(ex("Bulgarian Split Squat"))).toBe(true);
  });
  it("only fills remaining sets", () => {
    const rows = accessoryFillRows([ex("Lat Pulldown"), ex("Back Squat")], () => 1, "a", "2026-12-13");
    expect(rows.map((r) => r.set_number)).toEqual([2, 3]);
    expect(rows[0]?.weight_kg).toBe(20);
  });
});
