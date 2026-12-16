import { describe, expect, it } from "vitest";
import { applyOverload, DEFAULT_OVERLOAD, overloadSummary } from "./overload";
import { getTemplate } from "./strengthTemplates";
import { pctOf1RM } from "./intensity";
import { resizeTemplateWeeks } from "./blockLength";

const weeks = () => getTemplate("standard-pl")!.buildWeeks(4);

describe("overload options", () => {
  it("is a no-op when nothing is selected", () => {
    const base = weeks();
    expect(applyOverload(base, DEFAULT_OVERLOAD)).toEqual(base);
  });

  it("adds one RPE 8 over-warm single before main work, never on deload", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, overWarmSingles: true });
    const working = out.filter((w) => !/deload/i.test(w.label));
    const singles = working.flatMap((w) =>
      w.sessions.flatMap((s) => s.exercises.filter((e) => e.variation === "Over-warm single")),
    );
    expect(singles.length).toBeGreaterThan(0);
    for (const s of singles) {
      expect(s.target_sets).toBe(1);
      expect(s.target_reps).toBe(1);
      expect(s.target_rpe).toBe(8);
    }
    for (const w of working) {
      for (const s of w.sessions) {
        expect(s.exercises.filter((e) => e.variation === "Over-warm single").length).toBeLessThanOrEqual(1);
      }
    }
    const deload = out.find((w) => /deload/i.test(w.label))!;
    expect(
      deload.sessions.flatMap((s) => s.exercises).some((e) => e.variation === "Over-warm single"),
    ).toBe(false);
  });

  it("waves main lifts 5s/4s/3s across working weeks", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, waveLoading: true });
    const mainReps = (i: number) =>
      out[i].sessions
        .flatMap((s) => s.exercises)
        .filter((e) => e.exercise === "Back squat" && !e.variation?.includes("Pause"))
        .map((e) => e.target_reps);
    expect(mainReps(0)).toContain(5);
    expect(mainReps(1)).toContain(4);
    expect(mainReps(2)).toContain(3);
  });

  it("keeps only one main-stance pull per week when a stance is committed", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, deadliftStance: "sumo" });
    for (const w of out) {
      const mains = w.sessions
        .flatMap((s) => s.exercises)
        .filter((e) => e.exercise === "Deadlift");
      expect(mains.length).toBeLessThanOrEqual(1);
      if (mains[0]) expect(mains[0].variation).toBe("Sumo stance");
    }
  });

  it("consolidates bench into at most three differentiated days", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, benchConsolidation: true });
    for (const w of out) {
      const benchDays = w.sessions.filter((s) =>
        s.exercises.some((e) => /bench/i.test(`${e.exercise} ${e.variation ?? ""}`)),
      );
      expect(benchDays.length).toBeLessThanOrEqual(3);
    }
  });

  it("summarises selected options", () => {
    expect(overloadSummary({ ...DEFAULT_OVERLOAD, waveLoading: true })).toHaveLength(1);
  });
  it("recalculates same-lift kilos when wave reps and effort change", () => {
    const base = weeks().map(w => ({ ...w, sessions: w.sessions.map(s => ({ ...s, exercises: s.exercises.map(e => ({ ...e, target_weight_kg: 100 })) })) }));
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, waveLoading: true });
    const before = base[1]?.sessions[0]?.exercises[0];
    const after = out[1]?.sessions[0]?.exercises[0];
    if (!before || !after) throw new Error("Missing squat");
    const from = pctOf1RM(before.target_rpe ?? 7, before.target_reps) ?? 1;
    const to = pctOf1RM(after.target_rpe ?? 7, after.target_reps) ?? 1;
    expect(after.target_weight_kg).toBe(Math.round(100 * to / from / 2.5) * 2.5);
    expect(after.target_weight_kg).not.toBe(100);
  });
  it("clears load when the exercise truly changes, but keeps it on a stance commit", () => {
    const base = weeks().map(w => ({ ...w, sessions: w.sessions.map(s => ({ ...s, exercises: s.exercises.map(e => ({ ...e, target_weight_kg: 100 })) })) }));
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, deadliftStance: "sumo", benchConsolidation: true });
    for (const w of out) for (const [si, s] of w.sessions.entries()) for (const [ei, e] of s.exercises.entries()) {
      const before = base.find(b => b.week_index === w.week_index)?.sessions[si]?.exercises[ei];
      // A true exercise change (secondary pull becomes RDL, bench variant swap) clears the load.
      if (e.exercise === "Romanian deadlift" || (e.variation === "Touch-and-go" && before?.variation !== "Touch-and-go")) expect(e.target_weight_kg).toBeUndefined();
      // A stance label on the same lift keeps the prescribed kg (fix 7).
      if (e.exercise === "Deadlift" && e.variation === "Sumo stance") expect(e.target_weight_kg).toBe(100);
    }
  });
});

describe("wave loading (fix 6)", () => {
  const compSquat = (e: { exercise: string; variation?: string }) =>
    e.exercise === "Back squat" && (!e.variation || e.variation === "Competition stance");
  const squatRpe = (w: ReturnType<typeof weeks>[number]) =>
    w.sessions.flatMap((s) => s.exercises).find(compSquat)?.target_rpe;

  it("waves main lifts at RPE 7, 8 and 8.5 — never RPE 9–10 from a double-counted ramp", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, waveLoading: true });
    expect([squatRpe(out[0]), squatRpe(out[1]), squatRpe(out[2])]).toEqual([7, 8, 8.5]);
  });

  it("stretches a four-week wave to RPE 7, 7.5, 8 and 8.5 without restarting", () => {
    const base = resizeTemplateWeeks(weeks(), 4, false);
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, waveLoading: true });
    expect(out.map(squatRpe)).toEqual([7, 7.5, 8, 8.5]);
    expect(out.map((w) => w.sessions.flatMap((s) => s.exercises).find(compSquat)?.target_reps)).toEqual([5, 4, 4, 3]);
  });

  it("keeps the hardest step last in a six-week wave", () => {
    const base = resizeTemplateWeeks(weeks(), 6, false);
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, waveLoading: true });
    expect(out.map(squatRpe)).toEqual([7, 7.5, 7.5, 8, 8, 8.5]);
  });

  it("does not count an optional deload as a wave step", () => {
    const base = resizeTemplateWeeks(weeks(), 4, true);
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, waveLoading: true });
    expect(out.slice(0, 4).map(squatRpe)).toEqual([7, 7.5, 8, 8.5]);
    expect(out[4]?.kind).toBe("deload");
    expect(squatRpe(out[4]!)).toBe(6);
  });

  it("keeps a coach's +0.5 RPE tuning through the whole wave", () => {
    const tuned = weeks().map((w) => ({
      ...w,
      sessions: w.sessions.map((s) => ({ ...s, exercises: s.exercises.map((e) => compSquat(e) && e.target_rpe != null ? { ...e, target_rpe: e.target_rpe + 0.5 } : e) })),
    }));
    const out = applyOverload(tuned, { ...DEFAULT_OVERLOAD, waveLoading: true });
    expect([squatRpe(out[0]), squatRpe(out[1]), squatRpe(out[2])]).toEqual([7.5, 8.5, 9]);
  });

  it("never waves pause, tempo or touch-and-go variants", () => {
    const out = applyOverload(weeks(), { ...DEFAULT_OVERLOAD, waveLoading: true });
    const variants = out.flatMap((w) => w.sessions.flatMap((s) => s.exercises))
      .filter((e) => e.variation && /pause|tempo|touch/i.test(e.variation) && e.variation !== "Over-warm single" && e.variation !== "Competition grip & pause");
    for (const v of variants) expect(v.notes ?? "").not.toMatch(/Wave week/);
  });
});

describe("reconcileLoad with stance labels (fix 7)", () => {
  it("keeps the prescribed kg when a deadlift stance is committed", () => {
    const base = weeks().map((w) => ({
      ...w,
      sessions: w.sessions.map((s) => ({
        ...s,
        exercises: s.exercises.map((e) => e.exercise === "Deadlift" && (!e.variation || e.variation === "Competition stance") ? { ...e, target_weight_kg: 200 } : e),
      })),
    }));
    const out = applyOverload(base, { ...DEFAULT_OVERLOAD, deadliftStance: "sumo" });
    const committed = out.flatMap((w) => w.sessions.flatMap((s) => s.exercises))
      .filter((e) => e.exercise === "Deadlift" && e.variation === "Sumo stance");
    expect(committed.length).toBeGreaterThan(0);
    for (const e of committed) expect(e.target_weight_kg).toBe(200);
  });
});
