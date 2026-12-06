/**
 * Cloudflare Turnstile (free CAPTCHA) verification — optional. If
 * TURNSTILE_SECRET_KEY isn't set, verification is skipped so the public
 * forms keep working without it; set it (and the matching
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY) to require a solved challenge.
 */
export async function verifyTurnstileToken(
  token: string | undefined | null,
  remoteIp: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token, remoteip: remoteIp }),
    });
    const data = (await res.json()) as { success: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
