import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_NAME, createSessionCookieValue } from "@/lib/admin-auth";
import { verifyAdminCredentials } from "@/lib/admin-password";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { CSRF_COOKIE_NAME, generateCsrfToken } from "@/lib/csrf";

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  // Checked before touching the request body so a flood of malformed
  // requests is still throttled, and before verifyAdminCredentials, since
  // its scrypt hashing is deliberately slow (a flood of attempts would
  // otherwise burn CPU even when every one fails).
  const ipLimit = checkRateLimit(`login:ip:${getClientIp(request)}`, 20, WINDOW_MS);
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit.retryAfterSeconds);

  const { email, password } = await request.json();

  if (typeof email !== "string" || typeof password !== "string") {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  const emailLimit = checkRateLimit(`login:email:${email.toLowerCase()}`, 5, WINDOW_MS);
  if (!emailLimit.allowed) return rateLimitResponse(emailLimit.retryAfterSeconds);

  if (!verifyAdminCredentials(email, password)) {
    return NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });
  }

  const value = await createSessionCookieValue(email.toLowerCase());
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  // Not httpOnly — the admin dashboard's client components read this to
  // send it back as the X-CSRF-Token header (see lib/admin-fetch.ts).
  response.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(), {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });

  return response;
}
