import { normalizeBasePath } from "../config/base-path";

export function buildAuthRedirectUrl(origin: string, basePath: string): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}${normalizeBasePath(basePath)}/auth/callback/`;
}
