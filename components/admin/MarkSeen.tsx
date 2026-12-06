"use client";

import { useEffect } from "react";

/** Renders nothing — just clears the nav badge for `type` once this page actually mounts. */
export function MarkSeen({ type }: { type: "submissions" | "orders" }) {
  useEffect(() => {
    fetch("/api/admin/mark-seen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    }).catch(() => {});
  }, [type]);

  return null;
}
