"use client";

const CSRF_COOKIE_NAME = "adaramaluti_csrf";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", undefined]);

function readCsrfCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CSRF_COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Use this instead of the global `fetch` for every admin-dashboard request
 * to `/api/admin/*` (or any other session-gated admin route). It attaches
 * the CSRF token lib/require-admin.ts checks for on non-GET requests — a
 * plain `fetch` would get a 401 from a mutating admin route.
 */
export function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method?.toUpperCase();
  if (SAFE_METHODS.has(method)) return fetch(input, init);

  const token = readCsrfCookie();
  const headers = new Headers(init.headers);
  if (token) headers.set("X-CSRF-Token", token);

  return fetch(input, { ...init, headers });
}
