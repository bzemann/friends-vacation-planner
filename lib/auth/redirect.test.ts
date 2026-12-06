import { describe, expect, it } from "vitest";
import {
  buildAuthRedirectUrl,
  buildAuthRedirectUrlWithInvite,
  postLoginPath,
} from "./redirect";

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

const TOKEN = "0123456789abcdef0123456789abcdef";

describe("buildAuthRedirectUrlWithInvite", () => {
  it("appends a valid invite", () => {
    expect(buildAuthRedirectUrlWithInvite("https://x.io", "/a", TOKEN)).toBe(
      `https://x.io/a/auth/callback/?invite=${TOKEN}`,
    );
  });
  it("ignores missing or invalid invites", () => {
    expect(buildAuthRedirectUrlWithInvite("https://x.io", "", null)).toBe(
      "https://x.io/auth/callback/",
    );
    expect(buildAuthRedirectUrlWithInvite("https://x.io", "", "../evil")).toBe(
      "https://x.io/auth/callback/",
    );
  });
});

describe("postLoginPath", () => {
  it("goes to join for a valid token, lowercased", () => {
    expect(postLoginPath(TOKEN.toUpperCase())).toBe(`/join/?token=${TOKEN}`);
  });
  it("goes home otherwise", () => {
    expect(postLoginPath(null)).toBe("/");
    expect(postLoginPath("https://evil.com")).toBe("/");
    expect(postLoginPath("//evil.com")).toBe("/");
  });
});
