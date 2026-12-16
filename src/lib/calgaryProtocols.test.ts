import { describe, expect, it } from "vitest";
import { calgaryCompletedSets, calgaryE1rmRules, calgarySetTarget, CALGARY_DROP_RULES } from "./calgaryProtocols";

const top = (reps: number, rpe = 8, weight_kg = 180) => ({ set_number: 1, reps, rpe, weight_kg });
const exercise = (rules_version: string) => ({ target_reps: 3, target_weight_kg: 200, rules_version });

describe("Calgary-inspired set targets", () => {
  it("drops five percent from the actual top-set weight, not the planned weight", () => {
    expect(calgarySetTarget(exercise(CALGARY_DROP_RULES), [top(3, 8, 200)], 2)).toEqual({
      reps: 3, weight: 190, label: "5 % lastdrop från toppsetet",
    });
  });

  it("uses Calgary's 65/68/72/76 percent wave and 5/5/4/3 backoff reps", () => {
    const results = [1, 2, 3, 4].map((week) => calgarySetTarget(
      exercise(calgaryE1rmRules(week)), [top(week === 1 ? 3 : week === 2 ? 2 : 1)], 2,
    ));
    expect(results.map((target) => target?.weight)).toEqual([135, 137.5, 140, 147.5]);
    expect(results.map((target) => target?.reps)).toEqual([5, 5, 4, 3]);
    expect(results.map((target) => target?.label)).toEqual([
      "65 % av dagens E1RM", "68 % av dagens E1RM", "72 % av dagens E1RM", "76 % av dagens E1RM",
    ]);
  });

  it("does not invent an E1RM backoff before the top set has weight and RPE", () => {
    expect(calgarySetTarget(exercise(calgaryE1rmRules(1)), [], 2)?.weight).toBeNull();
    expect(calgarySetTarget(exercise(calgaryE1rmRules(1)), [top(3, 0)], 2)?.weight).toBeNull();
  });

  it("ignores warmups and leaves the top set itself unchanged", () => {
    const warmup = { ...top(3), is_warmup_reference: true };
    expect(calgarySetTarget(exercise(CALGARY_DROP_RULES), [warmup], 2)?.weight).toBe(190);
    expect(calgaryCompletedSets([warmup, top(3)])).toBe(1);
    expect(calgarySetTarget(exercise(calgaryE1rmRules(1)), [top(3)], 1)).toBeNull();
  });
});
