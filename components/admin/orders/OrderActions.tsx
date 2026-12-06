"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { adminFetch } from "@/lib/admin-fetch";

export function OrderActions({ reference }: { reference: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState<"paid" | "failed" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setStatus(status: "paid" | "failed") {
    if (status === "failed" && !window.confirm("Mark this order as failed?")) return;

    setSubmitting(status);
    setError(null);
    try {
      const res = await adminFetch(`/api/admin/orders/${reference}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Could not update order");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update order");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6">
      <h2 className="font-bold text-primary">Confirm Payment</h2>
      <p className="mt-1 text-xs text-gray-500">
        No payment gateway verifies this order automatically — confirm it once you see the transfer
        land in your account.
      </p>
      <div className="mt-4 flex gap-3">
        <Button onClick={() => setStatus("paid")} disabled={submitting !== null} className="flex-1">
          {submitting === "paid" ? "Marking..." : "Mark as Paid"}
        </Button>
        <Button
          onClick={() => setStatus("failed")}
          disabled={submitting !== null}
          variant="outline"
          className="flex-1"
        >
          {submitting === "failed" ? "Marking..." : "Mark as Failed"}
        </Button>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
