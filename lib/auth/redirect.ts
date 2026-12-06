import { normalizeBasePath } from "../config/base-path";
import { isInviteToken } from "./errors";

export function buildAuthRedirectUrl(origin: string, basePath: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}${normalizeBasePath(basePath)}/auth/callback/`;
}

/** Callback URL, with the invite token appended when one is given. */
export function buildAuthRedirectUrlWithInvite(
  origin: string,
  basePath: string,
  invite: string | null,
): string {
  const base = buildAuthRedirectUrl(origin, basePath);
  return isInviteToken(invite) ? `${base}?invite=${invite}` : base;
}

/**
 * Where to go after login. Only two shapes are ever returned, so this can
 * never become an open redirect.
 */
export function postLoginPath(invite: string | null): string {
  const lower = invite?.toLowerCase();
  return isInviteToken(lower) ? `/join/?token=${lower}` : "/";
}
