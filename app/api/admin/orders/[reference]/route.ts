import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/require-admin";
import { getOrderByReference, markOrderPaid, markOrderFailed } from "@/lib/db";

interface RouteParams {
  params: Promise<{ reference: string }>;
}

/**
 * Manual confirmation for orders with no payment-gateway webhook to verify
 * them automatically — bank transfers, or any order stuck pending.
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  const session = await requireAdminSession(request);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { reference } = await params;
  const order = getOrderByReference(reference);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const body = await request.json();
  if (body.status === "paid") markOrderPaid(reference);
  else if (body.status === "failed") markOrderFailed(reference);
  else return NextResponse.json({ error: "Invalid status" }, { status: 400 });

  return NextResponse.json({ order: getOrderByReference(reference) });
}
