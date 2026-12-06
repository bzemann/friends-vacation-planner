import { describe, expect, it } from "vitest";
import { mapGroupError } from "./errors";

describe("mapGroupError", () => {
  it("maps known errors", () => {
    expect(mapGroupError({ code: "P0001", message: "invite_invalid" })).toMatch(
      /invalid or has expired/,
    );
    expect(mapGroupError({ code: "23514", message: "x" })).toMatch(/1 and 100/);
    expect(
      mapGroupError({ code: "23502", message: 'null value in column "name"' }),
    ).toMatch(/1 and 100/);
    expect(mapGroupError({ code: "23502", message: "column other" })).toBe(
      "Something went wrong. Please try again.",
    );
    expect(mapGroupError({ code: "not_found" })).toMatch(/no longer exists/);
    expect(mapGroupError({ code: "28000", message: "x" })).toBe(
      "Please sign in again.",
    );
    expect(mapGroupError({ message: "not_authenticated" })).toBe(
      "Please sign in again.",
    );
    expect(mapGroupError({ code: "42501", message: "x" })).toMatch(
      /permission/,
    );
  });
  it("falls back without leaking raw text", () => {
    const m = mapGroupError({ code: "XX", message: "secret raw detail" });
    expect(m).toBe("Something went wrong. Please try again.");
    expect(mapGroupError(null)).toBe(m);
    expect(mapGroupError("str")).toBe(m);
  });
});
