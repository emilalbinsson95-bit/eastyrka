import { describe, expect, it } from "vitest";
import { deloadAdvice, loadResponse } from "./loadResponse";

const anchor = new Date("2026-12-16T12:00:00");
let n = 0;
const work = (date: string, exercise: string, kg: number, count: number) =>
  Array.from({ length: count }, (_, i) => ({ date, exercise, variation: null, set_number: i + 1, reps: 5, weight_kg: kg, rpe: 8, id: `${n++}` }));
// Four earlier weeks (days −41..−14) and two recent weeks (days −13..0).
const EARLIER = ["2026-11-06", "2026-11-13", "2026-11-20", "2026-11-27"];
const RECENT = ["2026-12-04", "2026-12-11"];
const block = (kgEarlier: number, kgRecent: number, setsEarlier: number, setsRecent: number, exercise = "Squat") => [
  ...EARLIER.flatMap((d) => work(d, exercise, kgEarlier, setsEarlier)),
  ...RECENT.flatMap((d) => work(d, exercise, kgRecent, setsRecent)),
];

describe("load response", () => {
  it("flags too hard only when load is up and measured strength is down", () => {
    const r = loadResponse(block(200, 190, 10, 15), [], anchor);
    expect(r.loadRatio).toBeCloseTo(1.5, 6);
    expect(r.lifts).toHaveLength(1);
    expect(r.lifts[0]?.changePct).toBeCloseTo(-5, 6);
    expect(r.verdict).toBe("tooHard");
  });

  it("reads high load with held strength as tolerated", () => {
    expect(loadResponse(block(200, 200, 10, 15), [], anchor).verdict).toBe("tolerating");
    expect(loadResponse(block(200, 197, 10, 15), [], anchor).verdict).toBe("tolerating");
  });

  it("points away from training when strength drops without higher load", () => {
    expect(loadResponse(block(200, 190, 10, 10), [], anchor).verdict).toBe("dropWithoutLoad");
    const two = [...block(200, 190, 6, 6), ...block(120, 114, 6, 6, "Bench press"), ...block(220, 220, 4, 4, "Deadlift")];
    expect(loadResponse(two, [], anchor).verdict).toBe("dropWithoutLoad");
    const one = [...block(200, 190, 6, 6), ...block(120, 120, 6, 6, "Bench press"), ...block(220, 220, 4, 4, "Deadlift")];
    expect(loadResponse(one, [], anchor).verdict).toBe("steady");
  });

  it("reads rising strength at normal load as responding", () => {
    expect(loadResponse(block(200, 206, 10, 10), [], anchor).verdict).toBe("responding");
  });

  it("stays silent without a usual week or a comparable lift", () => {
    expect(loadResponse(RECENT.flatMap((d) => work(d, "Squat", 200, 10)), [], anchor).verdict).toBe("insufficient");
    expect(loadResponse(block(100, 90, 10, 15, "Leg press"), [], anchor).verdict).toBe("insufficient");
  });

  it("uses daily form only as support, never as the verdict", () => {
    const days = (from: number, to: number, form: number) =>
      Array.from({ length: from - to + 1 }, (_, i) => ({ date: new Date(anchor.getTime() - (to + i) * 864e5).toISOString().slice(0, 10), daily_form: form }));
    const worse = [...days(34, 7, 7), ...days(6, 0, 5)];
    const hard = loadResponse(block(200, 190, 10, 15), worse, anchor);
    expect(hard.formChange).toBeCloseTo(-2, 6);
    expect(hard.formSupports).toBe(true);
    const fine = loadResponse(block(200, 200, 10, 10), worse, anchor);
    expect(fine.formSupports).toBe(true);
    expect(fine.verdict).toBe("steady");
    expect(loadResponse(block(200, 190, 10, 15), days(6, 0, 5), anchor).formChange).toBeNull();
  });
});

describe("deload advice", () => {
  it("recommends a deload after repeated measured drops during higher load", () => {
    const r = loadResponse(block(200, 190, 10, 15), [], anchor);
    expect(r.lifts[0]?.recentSessions).toBe(2);
    expect(deloadAdvice(r)).toBe("recommended");
  });

  it("recommends a deload when two lifts drop, even without daily-form answers", () => {
    const logs = [
      ...block(200, 190, 6, 20).filter((l) => l.date !== RECENT[1]),
      ...block(120, 114, 6, 20, "Bench press").filter((l) => l.date !== RECENT[1]),
      ...block(220, 220, 4, 6, "Deadlift"),
    ];
    const r = loadResponse(logs, [], anchor);
    expect(r.lifts.filter((l) => l.recentSessions === 1)).toHaveLength(2);
    expect(deloadAdvice(r)).toBe("recommended");
  });

  it("uses worse daily form as support for one thin strength reading", () => {
    const logs = block(200, 190, 10, 30).filter((l) => l.date !== RECENT[1]);
    const days = (from: number, to: number, form: number) =>
      Array.from({ length: from - to + 1 }, (_, i) => ({ date: new Date(anchor.getTime() - (to + i) * 864e5).toISOString().slice(0, 10), daily_form: form }));
    const r = loadResponse(logs, [...days(34, 7, 7), ...days(6, 0, 5)], anchor);
    expect(r.lifts[0]?.recentSessions).toBe(1);
    expect(deloadAdvice(r)).toBe("recommended");
  });

  it("suggests only a lighter session for one drop without supporting evidence", () => {
    const logs = block(200, 190, 10, 30).filter((l) => l.date !== RECENT[1]);
    const r = loadResponse(logs, [], anchor);
    expect(r.verdict).toBe("tooHard");
    expect(deloadAdvice(r)).toBe("lighter");
  });

  it("does not recommend a deload for high load with held strength", () => {
    expect(deloadAdvice(loadResponse(block(200, 200, 10, 15), [], anchor))).toBe("notNow");
  });

  it("points to recovery when strength drops without higher load", () => {
    expect(deloadAdvice(loadResponse(block(200, 190, 10, 10), [], anchor))).toBe("recovery");
  });

  it("stays silent when there is not enough comparison data", () => {
    expect(deloadAdvice(loadResponse([], [], anchor))).toBe("insufficient");
  });
});
