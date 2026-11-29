import { describe, expect, it } from "vitest";
import { isNetworkError } from "./offlineLogs";

describe("offline set queue", () => {
  it("queues only on network failures, not on rejected rows", () => {
    expect(isNetworkError({ message: "TypeError: Failed to fetch" })).toBe(true);
    expect(isNetworkError({ message: "Load failed" })).toBe(true);
    expect(isNetworkError({ message: "new row violates row-level security policy" })).toBe(false);
  });
});
