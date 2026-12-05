const INVITE_MESSAGE =
  "This email isn't invited yet. Ask a trip member for an invite link.";
const RATE_LIMIT_MESSAGE =
  "Too many attempts. Please wait a minute and try again.";
const CODE_MESSAGE = "That code is wrong or has expired. Request a new one.";
const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

/**
 * Maps any auth error to one of our own messages. Raw provider text is never
 * returned. A 403 means "not invited" when sending but "wrong or expired code"
 * when verifying.
 */
export function mapAuthError(err: unknown, step: "send" | "verify"): string {
  let status: number | undefined;
  let code = "";
  let message = "";
  if (typeof err === "object" && err !== null) {
    const e = err as { status?: unknown; code?: unknown; message?: unknown };
    if (typeof e.status === "number") status = e.status;
    if (typeof e.code === "string") code = e.code.toLowerCase();
    if (typeof e.message === "string") message = e.message.toLowerCase();
  }

  if (
    status === 429 ||
    code.includes("rate_limit") ||
    message.includes("rate limit") ||
    message.includes("security purposes")
  ) {
    return RATE_LIMIT_MESSAGE;
  }
  if (step === "verify") {
    if (
      code === "otp_expired" ||
      status === 403 ||
      message.includes("expired") ||
      message.includes("invalid")
    ) {
      return CODE_MESSAGE;
    }
    return FALLBACK_MESSAGE;
  }
  if (status === 403 || message.includes("invite-only")) {
    return INVITE_MESSAGE;
  }
  return FALLBACK_MESSAGE;
}

/** Invite tokens are lowercase hex strings of 16 to 128 characters. */
export function isInviteToken(s: unknown): s is string {
  return typeof s === "string" && /^[0-9a-f]{16,128}$/.test(s);
}
