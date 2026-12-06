import { normalizeBasePath } from "../config/base-path";

export function buildInviteUrl(
  origin: string,
  basePath: string,
  token: string,
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}${normalizeBasePath(basePath)}/join/?token=${token}`;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(s: unknown): s is string {
  return typeof s === "string" && UUID_RE.test(s);
}
