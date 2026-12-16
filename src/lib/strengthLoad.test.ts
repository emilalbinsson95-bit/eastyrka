import { describe, expect, it } from "vitest";
import { isLifterOnly, lifterLoadStatus, relativeIntensity, secondsPerRep, setLoad, weeklyLifterLoad, zoneForRatio } from "./strengthLoad";

const anchor = new Date("2026-12-16T12:00:00");
const set = (date: string, exercise: string, reps: number, weight_kg: number, rpe: number | null) => ({ date, exercise, reps, weight_kg, rpe });
const sets = (date: string, exercise: string, n: number, reps = 5, kg = 100, rpe: number | null = 8) =>
  Array.from({ length: n }, () => set(date, exercise, reps, kg, rpe));
const pts = (exercise: string, reps: number, rpe: number | null, kg = 100) => setLoad(set("d", exercise, reps, kg, rpe)).points;

describe("lifter load", () => {
  it("scores a squat set of 5 at RPE 8 as one point with its tonnage, time and intensity", () => {
    const s = setLoad(set("d", "Squat", 5, 160, 8));
    expect(s.points).toBeCloseTo(1, 6);
    expect(s.tonnageKg).toBe(800);
    expect(s.seconds).toBe(20);
    expect(s.intensity).toBeCloseTo(0.811, 3);
  });

  it("rises with more reps, with harder effort and with heavier relative load", () => {
    expect(pts("Squat", 6, 8)).toBeGreaterThan(pts("Squat", 5, 8));
    expect(pts("Squat", 5, 9)).toBeGreaterThan(pts("Squat", 5, 8));
    // Same time under load is worth more at a higher share of max.
    expect(relativeIntensity(3, 8)).toBeGreaterThan(relativeIntensity(8, 8));
    expect(secondsPerRep(6)).toBe(3);
    expect(secondsPerRep(10)).toBe(5);
  });

  it("does not depend on absolute kilos, so lifters of different strength compare", () => {
    expect(pts("Squat", 5, 8, 80)).toBe(pts("Squat", 5, 8, 220));
    expect(setLoad(set("d", "Squat", 5, 220, 8)).tonnageKg).toBe(1100);
  });

  it("counts fixed-percent sets as RPE 7 and reads RIR when RPE is missing", () => {
    expect(pts("Squat", 5, null)).toBe(pts("Squat", 5, 7));
    expect(pts("Squat", 5, 0)).toBe(pts("Squat", 5, 7));
    expect(setLoad({ ...set("d", "Squat", 5, 100, null), rir: 2 }).points).toBeCloseTo(1, 6);
  });

  it("weighs bench below squat and deadlift, and accessories lowest", () => {
    expect(pts("Deadlift", 5, 8)).toBeCloseTo(1, 6);
    expect(pts("Bench press", 5, 8)).toBeCloseTo(0.75, 6);
    expect(pts("Leg press", 5, 8)).toBeCloseTo(0.5, 6);
    expect(setLoad({ ...set("d", "Squat", 5, 100, 8), variation: "Paused" }).lift).toBe("squat");
    expect(setLoad(set("d", "Romanian deadlift", 8, 100, 8)).lift).toBe("accessory");
  });

  it("counts holds by their seconds without adding tonnage", () => {
    const hold = setLoad(set("d", "Snatch grip hold", 30, 100, 8));
    expect(hold.seconds).toBe(30);
    expect(hold.tonnageKg).toBe(0);
    expect(hold.lift).toBe("accessory");
    expect(hold.points).toBeGreaterThan(0);
  });

  it("splits a Monday week per lift", () => {
    const rows = [...sets("2026-12-14", "Squat", 6), ...sets("2026-12-15", "Bench press", 4), ...sets("2026-12-07", "Deadlift", 3)];
    expect(weeklyLifterLoad(rows, 2, anchor)).toEqual([
      { weekStart: "2026-12-07", squat: 0, deadlift: 3, bench: 0, accessory: 0, total: 3 },
      { weekStart: "2026-12-14", squat: 6, deadlift: 0, bench: 3, accessory: 0, total: 9 },
    ]);
  });

  it("compares the last seven days with the four weeks before them", () => {
    const usual = ["2026-11-13", "2026-11-20", "2026-11-27", "2026-12-04"].flatMap((d) => sets(d, "Squat", 10));
    const hard = lifterLoadStatus([...usual, ...sets("2026-12-14", "Squat", 16)], anchor);
    expect(hard.usual.total).toBeCloseTo(10, 6);
    expect(hard.usual.tonnageKg).toBe(5000);
    expect(hard.recent.squat).toBeCloseTo(16, 6);
    expect(hard.recent.tonnageKg).toBe(8000);
    expect(hard.recent.minutes).toBeCloseTo((16 * 20) / 60, 6);
    expect(hard.recent.intensityPct).toBeCloseTo(81.1, 1);
    expect(hard.ratio).toBeCloseTo(1.6, 6);
    expect(hard.zone).toBe("veryHigh");
    expect(lifterLoadStatus([...usual, ...sets("2026-12-14", "Squat", 10)], anchor).zone).toBe("normal");
    expect(lifterLoadStatus(sets("2026-12-14", "Squat", 10), anchor).zone).toBe("insufficient");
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
