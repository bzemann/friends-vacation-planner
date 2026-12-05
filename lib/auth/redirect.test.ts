import { describe, expect, it } from "vitest";
import { buildAuthRedirectUrl } from "./redirect";

describe("buildAuthRedirectUrl", () => {
  it("works with an empty base path", () => {
    expect(buildAuthRedirectUrl("http://localhost:3000", "")).toBe(
      "http://localhost:3000/auth/callback/",
    );
  });

  it("includes the Pages base path", () => {
    expect(
      buildAuthRedirectUrl(
        "https://example.github.io",
        "/friends-vacation-planner",
      ),
    ).toBe("https://example.github.io/friends-vacation-planner/auth/callback/");
  });

  it("normalizes trailing and duplicate slashes in the base path", () => {
    expect(buildAuthRedirectUrl("https://example.com", "//app//")).toBe(
      "https://example.com/app/auth/callback/",
    );
    expect(buildAuthRedirectUrl("https://example.com", "/")).toBe(
      "https://example.com/auth/callback/",
    );
  });

  it("strips trailing slashes from the origin", () => {
    expect(buildAuthRedirectUrl("https://example.com/", "/app")).toBe(
      "https://example.com/app/auth/callback/",
    );
  });
});
