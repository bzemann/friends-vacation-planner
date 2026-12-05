import { describe, expect, it } from "vitest";
import { isInviteToken, mapAuthError } from "./errors";

const INVITE =
  "This email isn't invited yet. Ask a trip member for an invite link.";
const RATE = "Too many attempts. Please wait a minute and try again.";
const CODE = "That code is wrong or has expired. Request a new one.";
const FALLBACK = "Something went wrong. Please try again.";

describe("mapAuthError", () => {
  it("maps rate limits for both steps", () => {
    for (const step of ["send", "verify"] as const) {
      expect(mapAuthError({ status: 429 }, step)).toBe(RATE);
      expect(
        mapAuthError(
          { message: "For security purposes, wait 20 seconds." },
          step,
        ),
      ).toBe(RATE);
      expect(mapAuthError({ message: "email rate limit exceeded" }, step)).toBe(
        RATE,
      );
      expect(mapAuthError({ code: "over_email_send_rate_limit" }, step)).toBe(
        RATE,
      );
    }
  });

  it("send step: 403 and invite-only mean not invited", () => {
    expect(mapAuthError({ status: 403, message: "x" }, "send")).toBe(INVITE);
    expect(mapAuthError({ message: "Signup is invite-only." }, "send")).toBe(
      INVITE,
    );
  });

  it("send step: does not map invalid to the code message", () => {
    expect(mapAuthError({ message: "Invalid something" }, "send")).toBe(
      FALLBACK,
    );
  });

  it("verify step: 403 otp_expired maps to the code message", () => {
    expect(
      mapAuthError(
        { status: 403, code: "otp_expired", message: "Token has expired" },
        "verify",
      ),
    ).toBe(CODE);
    expect(mapAuthError({ status: 403 }, "verify")).toBe(CODE);
    expect(mapAuthError({ code: "otp_expired" }, "verify")).toBe(CODE);
    expect(mapAuthError({ message: "Invalid token" }, "verify")).toBe(CODE);
  });

  it("falls back for everything else", () => {
    for (const step of ["send", "verify"] as const) {
      expect(mapAuthError(new Error("boom"), step)).toBe(FALLBACK);
      expect(mapAuthError(null, step)).toBe(FALLBACK);
      expect(mapAuthError("string", step)).toBe(FALLBACK);
      expect(mapAuthError(undefined, step)).toBe(FALLBACK);
    }
  });

  it("never returns raw provider text", () => {
    expect(mapAuthError({ message: "secret-detail-123" }, "send")).toBe(
      FALLBACK,
    );
  });
});

describe("isInviteToken", () => {
  it("accepts hex of length 16 to 128", () => {
    expect(isInviteToken("a".repeat(16))).toBe(true);
    expect(isInviteToken("0123456789abcdef".repeat(5))).toBe(true);
    expect(isInviteToken("f".repeat(128))).toBe(true);
  });

  it("rejects everything else", () => {
    expect(isInviteToken("")).toBe(false);
    expect(isInviteToken("A".repeat(32))).toBe(false);
    expect(isInviteToken("a".repeat(15))).toBe(false);
    expect(isInviteToken("a".repeat(129))).toBe(false);
    expect(isInviteToken("g".repeat(32))).toBe(false);
    expect(isInviteToken(`${"a".repeat(32)} `)).toBe(false);
    expect(isInviteToken(null)).toBe(false);
    expect(isInviteToken(123)).toBe(false);
  });
});
