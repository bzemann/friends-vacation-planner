import { describe, expect, it } from "vitest";
import { buildInviteUrl, isUuid } from "./urls";

describe("buildInviteUrl", () => {
  it("works with an empty base path", () => {
    expect(buildInviteUrl("http://localhost:3000", "", "abc")).toBe(
      "http://localhost:3000/join/?token=abc",
    );
  });
  it("includes a normalized base path and strips origin slashes", () => {
    expect(buildInviteUrl("https://x.io/", "//app//", "abc")).toBe(
      "https://x.io/app/join/?token=abc",
    );
  });
});

describe("isUuid", () => {
  it("accepts uuids", () => {
    expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
  });
  it("rejects other values", () => {
    expect(isUuid("nope")).toBe(false);
    expect(isUuid(null)).toBe(false);
    expect(isUuid("123e4567-e89b-12d3-a456-42661417400")).toBe(false);
  });
});
