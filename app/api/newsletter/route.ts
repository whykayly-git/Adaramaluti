import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { insertNewsletterSubscriber } from "@/lib/db";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().email() });

export async function POST(request: NextRequest) {
  const limit = checkRateLimit(`newsletter:ip:${getClientIp(request)}`, 10, 15 * 60 * 1000);
  if (!limit.allowed) return rateLimitResponse(limit.retryAfterSeconds);

  const body = await request.json();

  // Honeypot: a hidden field real visitors never fill in.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  insertNewsletterSubscriber(parsed.data.email);

  return NextResponse.json({ ok: true });
}
