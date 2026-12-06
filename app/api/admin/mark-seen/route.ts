import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { markSubmissionsSeen, markOrdersSeen } from "@/lib/db";

/**
 * Called from the client once a page actually mounts in the browser (see
 * components/admin/MarkSeen.tsx) — never from the page's own Server
 * Component body, since Next.js prefetches <Link> targets in the
 * background, which would run that code (and clear the badge) before the
 * admin ever visited the page.
 */
export async function POST(request: NextRequest) {
  const session = await requireAdminSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  if (body.type === "submissions") markSubmissionsSeen();
  else if (body.type === "orders") markOrdersSeen();
  else return NextResponse.json({ error: "Invalid type" }, { status: 400 });

  return NextResponse.json({ ok: true });
}
