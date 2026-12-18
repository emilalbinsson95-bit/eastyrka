import { describe, expect, it } from "vitest";
import { blockEnd, blockWeeks, defaultSeason, generatorSettingsSchema, rescheduleFuture, seasonBlocksSchema, scheduleBlocks, validateSeason } from "./seasonPlanning";

describe("coach season planning", () => {
  it("defaults to ordinary progression and preserves an explicitly saved push block choice",()=>{
    expect(generatorSettingsSchema.parse({}).usePush).toBe(false);
    expect(generatorSettingsSchema.parse({usePush:true}).usePush).toBe(true);
    expect(generatorSettingsSchema.parse({usePush:false}).usePush).toBe(false);
  });
  it("accepts 2–6 peak weeks and 2–6 training days and rejects values outside those ranges", () => {
    for (const weeks of [2, 3, 4, 5, 6]) for (const days of [2, 3, 4, 5, 6]) {
      const block = { ...defaultSeason("2026-10-19")[1], startDate: "2026-10-19", peakWeeks: weeks, daysPerWeek: days };
      expect(validateSeason([block], "")).toBeNull();
      expect(blockWeeks(block)).toBe(weeks);
    }
    const block = defaultSeason("2026-10-19")[1];
    expect(blockEnd({ ...block, startDate: "2026-10-19", peakWeeks: 6 })).toBe("2026-11-29");
    for (const peakWeeks of [1, 7, 2.5]) expect(seasonBlocksSchema.safeParse([{ ...block, peakWeeks }]).success).toBe(false);
    for (const daysPerWeek of [1, 7]) expect(validateSeason([{ ...block, daysPerWeek }], "")).not.toBeNull();
  });
  it("supports own blocks of 1–24 weeks without a generator template", () => {
    const block = { ...defaultSeason("2026-10-19")[0], templateId: "manual", manualWeeks: 6, daysPerWeek: 2 };
    expect(seasonBlocksSchema.safeParse([block]).success).toBe(true);
    expect(blockWeeks(block)).toBe(6);
    expect(blockEnd(block)).toBe("2026-11-29");
    expect(validateSeason([block], "2026-11-30")).toBeNull();
    expect(validateSeason([block], "2026-11-29")).toContain("tävlingsdatumet");
    for (const weeks of [0, 25, 2.5]) expect(seasonBlocksSchema.safeParse([{ ...block, manualWeeks: weeks }]).success).toBe(false);
  });
  it("requires unprepared peaks to end directly before competition but never moves prepared programs", () => {
    const block = { ...defaultSeason("2026-10-19")[1], startDate: "2026-12-12" };
    expect(validateSeason([block], "2027-01-23")).toBeNull();
    expect(validateSeason([{ ...block, startDate: "2026-12-11" }], "2027-01-23")).toContain("direkt före");
    expect(validateSeason([{ ...block, startDate: "2026-12-11", mesocycleId: "22222222-2222-2222-2222-222222222222" }], "2027-01-23")).toBeNull();
  });
  it("reflows future blocks when own block length changes and preserves prepared programs", () => {
    const blocks = defaultSeason("2026-10-19");
    blocks[0] = { ...blocks[0], templateId: "manual", manualWeeks: 4 };
    blocks.push({ ...blocks[1], id:"later", startDate:"2027-01-01" });
    blocks[2].mesocycleId = "22222222-2222-2222-2222-222222222222";
    const next = rescheduleFuture(blocks, blocks[0].id, { manualWeeks: 6 });
    expect(next[1].startDate).toBe("2026-11-30");
    expect(next[2].startDate).toBe(blocks[2].startDate);
    expect(blocks[0].manualWeeks).toBe(4);
    expect(blockWeeks({ ...blocks[0], manualWeeks: undefined })).toBe(4);
  });
  it("places three volume weeks without deload and six D0 weeks before the meet", () => {
    const blocks = defaultSeason("2026-10-19");
    expect(blockWeeks(blocks[0])).toBe(3);
    expect(blocks.map((b) => b.startDate)).toEqual(["2026-10-19", "2026-11-09"]);
    expect(blockEnd(blocks[1])).toBe("2026-12-20");
    expect(validateSeason(blocks, "2026-12-21")).toBeNull();
  });
  it("rejects overlap with a competition or between blocks", () => {
    const blocks = defaultSeason("2026-10-19");
    expect(validateSeason(blocks, "2026-12-20")).toContain("tävlingsdatumet");
    blocks[1].startDate = blocks[0].startDate;
    expect(validateSeason(blocks, "")).toContain("överlapp");
  });
  it("reschedules after a template duration change without changing the input", () => {
    const blocks = defaultSeason("2026-10-19");
    const changed = blocks.map((b, i) => i === 0 ? { ...b, templateId: "peak-3w", daysPerWeek: 3 } : b);
    const result = scheduleBlocks(changed, "2026-10-19");
    expect(result[1].startDate).toBe("2026-11-09");
    expect(blocks[1].startDate).toBe("2026-11-09");
  });
  it("validates frequency for the selected template", () => {
    const blocks = defaultSeason("2026-10-19");
    blocks[1].templateId = "runner-strength";
    blocks[1].daysPerWeek = 3;
    expect(validateSeason(blocks, "")).toContain("träningsdagar");
  });
  it("rejects unsupported or unsafe saved generator settings", () => {
    expect(generatorSettingsSchema.safeParse({ tuning: { volume: 3, intensity: 0, accessory: 1, mainLifts: 1 } }).success).toBe(false);
    expect(generatorSettingsSchema.safeParse({ volumeDeltas: { squat: 1.5, bench: 0, deadlift: 0 } }).success).toBe(false);
    expect(generatorSettingsSchema.parse({}).volumeDeltas).toEqual({ squat: 0, bench: 0, deadlift: 0 });
    expect(generatorSettingsSchema.safeParse({ setProtocols: { squat: "calgary-drop", bench: "calgary-e1rm", deadlift: "keep", accessories: "keep" } }).success).toBe(true);
    expect(generatorSettingsSchema.safeParse({ setProtocols: { squat: "keep", bench: "keep", deadlift: "keep", accessories: "calgary-drop" } }).success).toBe(false);
  });
});