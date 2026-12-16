import { describe, expect, it } from "vitest";
import { isLifterOnly, lifterLoadStatus, loadLift, setEffort, setLoad, weeklyLifterLoad, zoneForRatio } from "./strengthLoad";

const anchor = new Date("2026-12-16T12:00:00");
const sets = (date: string, exercise: string, n: number, rpe: number | null) =>
  Array.from({ length: n }, () => ({ date, exercise, rpe }));

describe("lifter load", () => {
  it("scores one squat set at RPE 8 as one point and scales with effort", () => {
    expect(setEffort(8)).toBe(1);
    expect(setEffort(6)).toBe(0.5);
    expect(setEffort(10)).toBe(1.5);
    expect(setEffort(3)).toBe(0.25);
    expect(setLoad({ date: "2026-12-14", exercise: "Squat", rpe: 8 })).toEqual({ lift: "squat", points: 1 });
  });

  it("counts fixed-percent sets as RPE 7 and reads RIR when RPE is missing", () => {
    expect(setEffort(null)).toBe(0.75);
    expect(setEffort(0)).toBe(0.75);
    expect(setEffort(null, 2)).toBe(1);
  });

  it("weighs bench below squat and deadlift, and accessories lowest", () => {
    expect(setLoad({ date: "d", exercise: "Deadlift", rpe: 8 }).points).toBe(1);
    expect(setLoad({ date: "d", exercise: "Bench press", rpe: 8 }).points).toBe(0.75);
    expect(setLoad({ date: "d", exercise: "Leg press", rpe: 8 }).points).toBe(0.5);
    expect(loadLift({ exercise: "Squat", variation: "Paused" })).toBe("squat");
    expect(loadLift({ exercise: "Romanian deadlift" })).toBe("accessory");
  });

  it("splits a Monday week per lift", () => {
    const rows = [...sets("2026-12-14", "Squat", 6, 8), ...sets("2026-12-15", "Bench press", 4, 8), ...sets("2026-12-07", "Deadlift", 3, 9)];
    const weeks = weeklyLifterLoad(rows, 2, anchor);
    expect(weeks).toEqual([
      { weekStart: "2026-12-07", squat: 0, deadlift: 3.8, bench: 0, accessory: 0, total: 3.8 },
      { weekStart: "2026-12-14", squat: 6, deadlift: 0, bench: 3, accessory: 0, total: 9 },
    ]);
  });

  it("compares the last seven days with the four weeks before them", () => {
    const usual = ["2026-11-13", "2026-11-20", "2026-11-27", "2026-12-04"].flatMap((d) => sets(d, "Squat", 10, 8));
    const hard = lifterLoadStatus([...usual, ...sets("2026-12-14", "Squat", 16, 8)], anchor);
    expect(hard.usual.total).toBe(10);
    expect(hard.recent.squat).toBe(16);
    expect(hard.ratio).toBe(1.6);
    expect(hard.zone).toBe("veryHigh");
    expect(lifterLoadStatus([...usual, ...sets("2026-12-14", "Squat", 10, 8)], anchor).zone).toBe("normal");
    expect(lifterLoadStatus(sets("2026-12-14", "Squat", 10, 8), anchor).zone).toBe("insufficient");
    expect(zoneForRatio(0.5)).toBe("low");
    expect(zoneForRatio(1.3)).toBe("high");
  });

  it("treats an athlete as a pure lifter only without recent completed endurance", () => {
    expect(isLifterOnly([], anchor)).toBe(true);
    expect(isLifterOnly([{ date: "2026-12-01", status: "planned" }], anchor)).toBe(true);
    expect(isLifterOnly([{ date: "2026-07-01", status: "completed" }], anchor)).toBe(true);
    expect(isLifterOnly([{ date: "2026-12-01", status: "completed" }], anchor)).toBe(false);
  });
});
