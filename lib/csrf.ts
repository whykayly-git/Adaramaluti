import { randomBytes, timingSafeEqual } from "crypto";
import type { NextRequest } from "next/server";

/**
 * Double-submit cookie CSRF protection, layered on top of the session
 * cookie's SameSite=Lax (which already blocks it being sent on a cross-site
 * POST — this is defense in depth for older browsers or SameSite edge
 * cases). The token itself carries no secret meaning; what makes it work is
 * that a cross-origin page can't read this cookie to copy its value into
 * the header, since cookies aren't readable across origins.
 */

export const CSRF_COOKIE_NAME = "adaramaluti_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

export function verifyCsrfToken(request: NextRequest): boolean {
  if (SAFE_METHODS.has(request.method)) return true;

  const cookieToken = request.cookies.get(CSRF_COOKIE_NAME)?.value;
  const headerToken = request.headers.get(CSRF_HEADER_NAME);
  if (!cookieToken || !headerToken) return false;

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
