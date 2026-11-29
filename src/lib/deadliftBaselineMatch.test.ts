import { expect, test } from "vitest";
import { matchBaseline } from "./individualisation";
test("plain Deadlift template row uses the Conventional Deadlift baseline, never sumo", () => {
  expect(matchBaseline({ exercise: "Deadlift", variation: "Competition stance" }, [{ exercise: "Conventional Deadlift", one_rm_kg: 260 }] as never)?.one_rm_kg).toBe(260);
  expect(matchBaseline({ exercise: "Deadlift" }, [{ exercise: "Sumo deadlift", one_rm_kg: 200 }] as never)).toBeUndefined();
});
