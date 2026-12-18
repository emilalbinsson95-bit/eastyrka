import { describe, expect, it } from "vitest";
import { resizeTemplateWeeks, templateShape } from "./blockLength";
import { getTemplate } from "./strengthTemplates";
import { blockWeeks, type SeasonBlock } from "./seasonPlanning";

const t = getTemplate("standard-pl")!;
const base = t.buildWeeks(4);
const maxRpe = (w: ReturnType<typeof t.buildWeeks>) => Math.max(...w.flatMap((x) => x.sessions.flatMap((s) => s.exercises.map((e) => e.target_rpe ?? 0))));

describe("block length", () => {
  it("standard generation keeps three working weeks and no automatic deload", () => {
    const shape = templateShape(base);
    expect(shape).toEqual({ workingWeeks: 3, deload: false });
    const generated = resizeTemplateWeeks(base, shape.workingWeeks, shape.deload);
    expect(generated).toHaveLength(3);
    expect(generated.every((week) => week.kind === "working")).toBe(true);
    expect(generated).toEqual(base.slice(0, 3));
  });
  it("6 working weeks + deload gives 7 weeks, deload last", () => {
    const w = resizeTemplateWeeks(base, 6, true);
    expect(w).toHaveLength(7);
    expect(w.map((x) => x.week_index)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(w[6].kind).toBe("deload");
    expect(w.slice(0, 6).every((x) => x.kind !== "deload")).toBe(true);
  });
  it("longer blocks never exceed the template's hardest week", () => {
    expect(maxRpe(resizeTemplateWeeks(base, 9, false))).toBe(maxRpe(base));
  });
  it("a four-week block climbs every week and ends on the template's hardest week", () => {
    const w = resizeTemplateWeeks(base, 4, false);
    const squat = w.map((x) => x.sessions[0]!.exercises[0]!);
    expect(squat.map((e) => e.target_rpe)).toEqual([7, 7.5, 8, 8.5]);
    expect(squat.map((e) => `${e.target_sets}x${e.target_reps}`)).toEqual(["4x5", "5x5", "5x4", "5x3"]);
    expect(w[3]!.sessions).toEqual(base[2]!.sessions);
    expect(w.map((x) => x.label)).toEqual(["Accumulation 1", "Accumulation 2", "Accumulation 3", "Accumulation 4"]);
  });
  it("standard variants reach RPE 8 while the main work reaches 8.5, with deload still light",()=>{
    const weeks=resizeTemplateWeeks(base,4,true);
    for(const name of ["Close-grip bench","Deficit deadlift"]){
      const effort=weeks.slice(0,4).map(w=>w.sessions.flatMap(s=>s.exercises).find(e=>e.exercise===name)!.target_rpe);
      expect(effort).toEqual([7,7.5,7.5,8]);
    }
    const light=weeks[4]!.sessions.flatMap(s=>s.exercises).find(e=>e.exercise==="Close-grip bench")!;
    expect(light.target_rpe).toBe(6);
  });
  it("long blocks never restart: effort only rises, accessories included", () => {
    for (const n of [5, 6, 8, 12]) {
      const w = resizeTemplateWeeks(base, n, false);
      const rows = w.map((x) => x.sessions.flatMap((s) => s.exercises.map((e) => e.target_rpe ?? 0)));
      for (let i = 1; i < n; i++) rows[i]!.forEach((rpe, k) => expect(rpe).toBeGreaterThanOrEqual(rows[i - 1]![k]!));
      expect(w[n - 1]!.sessions).toEqual(base[2]!.sessions);
    }
  });
  it("deload can be turned off", () => {
    const w = resizeTemplateWeeks(base, 5, false);
    expect(w).toHaveLength(5);
    expect(w.some((x) => x.kind === "deload")).toBe(false);
  });
  it("season block length follows coach choice", () => {
    const b: SeasonBlock = { id: "a", name: "A", focus: "volume", templateId: "standard-pl", startDate: "2026-11-02", daysPerWeek: 4, notes: "" };
    expect(blockWeeks(b)).toBe(3);
    expect(blockWeeks({ ...b, workingWeeks: 6, deload: true })).toBe(7);
    expect(blockWeeks({ ...b, workingWeeks: 5, deload: false })).toBe(5);
  });
});

import { reflowAfter } from "./seasonPlanning";
describe("adjusting a running season", () => {
  const mk = (id: string, start: string, extra: Partial<SeasonBlock> = {}): SeasonBlock => ({ id, name: id, focus: "strength", templateId: "standard-pl", startDate: start, daysPerWeek: 4, notes: "", ...extra });
  it("an extra week on a prepared block moves the next unprepared block one week, keeping its gap", () => {
    const before = [mk("a", "2026-11-02", { mesocycleId: "00000000-0000-4000-8000-000000000001", adjustedWeeks: 4 }), mk("b", "2026-12-07")];
    const after = reflowAfter([{ ...before[0], adjustedWeeks: 5 }, before[1]], 0, before);
    expect(after[1].startDate).toBe("2026-12-14");
  });
  it("prepared later blocks never move", () => {
    const id = "00000000-0000-4000-8000-000000000002";
    const before = [mk("a", "2026-11-02", { mesocycleId: id, adjustedWeeks: 4 }), mk("b", "2026-12-07", { mesocycleId: id })];
    expect(reflowAfter([{ ...before[0], adjustedWeeks: 5 }, before[1]], 0, before)[1].startDate).toBe("2026-12-07");
  });
});

import { peakTarget, validateSeason } from "./seasonPlanning";
describe("primary and secondary competitions", () => {
  const sec = [{ id: "serie", name: "Serietävling", date: "2026-12-12" }];
  const peak = (start: string, end: string, competitionId?: string): SeasonBlock => ({ id: `p${start}`, name: "Topp", focus: "competition", templateId: "peak-3w", startDate: start, endDate: end, peakWeeks: 2, daysPerWeek: 4, notes: "", competitionId });
  it("a peak aimed at the secondary meet must end the day before it", () => {
    expect(peakTarget(peak("2026-11-28", "2026-12-11", "serie"), "2027-03-06", sec)).toBe("2026-12-12");
    expect(validateSeason([peak("2026-11-28", "2026-12-11", "serie")], "2027-03-06", sec)).toBeNull();
    expect(validateSeason([peak("2026-11-27", "2026-12-10", "serie")], "2027-03-06", sec)).toMatch(/före sin tävling/);
  });
  it("secondary meets must come before the primary meet", () => {
    expect(validateSeason([peak("2026-11-28", "2026-12-11", "serie")], "2026-12-01", sec)).toMatch(/före huvudtävlingen/);
  });
  it("no block may run across a competition day", () => {
    const b: SeasonBlock = { id: "v", name: "Volym", focus: "volume", templateId: "standard-pl", startDate: "2026-12-07", daysPerWeek: 4, notes: "" };
    expect(validateSeason([b], "2027-03-06", sec)).toMatch(/tävlingsdag/);
  });
});

import { rescheduleFuture } from "./seasonPlanning";
describe("peaks stay anchored", () => {
  it("shortening an earlier block does not move or lengthen a 2-week peak", () => {
    const v: SeasonBlock = { id: "v", name: "V", focus: "volume", templateId: "standard-pl", startDate: "2026-11-03", daysPerWeek: 4, notes: "" };
    const pk: SeasonBlock = { id: "p", name: "P", focus: "competition", templateId: "peak-3w", startDate: "2026-11-28", endDate: "2026-12-11", peakWeeks: 2, daysPerWeek: 4, notes: "" };
    const out = rescheduleFuture([v, pk], "v", { workingWeeks: 3, deload: false });
    expect(out[1].startDate).toBe("2026-11-28");
    expect(blockWeeks(out[1])).toBe(2);
  });
});
