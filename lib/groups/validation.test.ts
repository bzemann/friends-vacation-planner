import { describe, expect, it } from "vitest";
import { validateDisplayName, validateGroupName } from "./validation";

describe("validateGroupName", () => {
  it("trims", () => {
    expect(validateGroupName("  Crew ")).toEqual({ ok: true, name: "Crew" });
  });
  it("rejects empty and whitespace", () => {
    expect(validateGroupName("").ok).toBe(false);
    expect(validateGroupName("   ").ok).toBe(false);
  });
  it("enforces 100 chars", () => {
    expect(validateGroupName("a".repeat(100)).ok).toBe(true);
    expect(validateGroupName("a".repeat(101)).ok).toBe(false);
  });
});

describe("validateDisplayName", () => {
  it("trims", () => {
    expect(validateDisplayName(" Anna ")).toEqual({ ok: true, name: "Anna" });
  });
  it("enforces 80 chars", () => {
    expect(validateDisplayName("a".repeat(80)).ok).toBe(true);
    expect(validateDisplayName("a".repeat(81)).ok).toBe(false);
    expect(validateDisplayName(" ").ok).toBe(false);
  });
});
