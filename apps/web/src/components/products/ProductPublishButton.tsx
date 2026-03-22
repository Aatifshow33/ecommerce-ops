"use client";

import { useState, useTransition } from "react";
import { publishProductAction } from "../../lib/actions";

interface Props {
  productId: string;
  productStatus: string;
  targetPrice: string | null;
  shopifyProductId: string | null;
  updatedAt: string;
}

function formatSyncDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ProductPublishButton({
  productId,
  productStatus,
  targetPrice,
  shopifyProductId,
  updatedAt,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successLabel, setSuccessLabel] = useState<string | null>(null);

  // ── Blocked: non-active product ───────────────────────────────────────────
  if (productStatus !== "active") {
    return (
      <span className="rounded bg-[#1e2030] px-1.5 py-0.5 text-[10px] text-[#555a75]">
        {productStatus}
      </span>
    );
  }

  // ── Blocked: active but no price set ─────────────────────────────────────
  if (targetPrice == null) {
    return (
      <span className="text-[10px] text-[#555a75]" title="Set a target price before publishing">
        set price to publish
      </span>
    );
  }

  function handlePublish() {
    setError(null);
    setSuccessLabel(null);
    startTransition(async () => {
      const result = await publishProductAction(productId);
      if ("error" in result) {
        setError(result.error);
        setTimeout(() => setError(null), 4000);
      } else {
        setSuccessLabel(result.created ? "Published!" : "Synced!");
        setTimeout(() => setSuccessLabel(null), 3000);
      }
    });
  }

  // ── Published: has Shopify ID ─────────────────────────────────────────────
  if (shopifyProductId) {
    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="rounded bg-green-900/40 px-1.5 py-0.5 font-mono text-[10px] text-green-400">
          {shopifyProductId}
        </span>
        <span className="text-[9px] text-[#555a75]" title={`Last updated: ${formatSyncDate(updatedAt)}`}>
          updated {formatSyncDate(updatedAt)}
        </span>
        <button
          onClick={handlePublish}
          disabled={isPending}
          className="text-[10px] text-[#8b8fa8] hover:text-white disabled:opacity-50"
        >
          {isPending ? "Syncing…" : "Sync to Shopify"}
        </button>
        {successLabel && (
          <span className="text-[10px] text-green-400">{successLabel}</span>
        )}
        {error && (
          <span className="text-[10px] text-red-400">{error}</span>
        )}
      </div>
    );
  }

  // ── Ready: active + price, not yet published ──────────────────────────────
  return (
    <div className="flex flex-col items-start gap-0.5">
      <button
        onClick={handlePublish}
        disabled={isPending}
        className="rounded border border-indigo-500/40 px-2 py-0.5 text-[10px] font-medium text-indigo-400 hover:border-indigo-400 hover:text-indigo-300 disabled:opacity-50"
      >
        {isPending ? "Publishing…" : "Publish to Shopify"}
      </button>
      {successLabel && (
        <span className="text-[10px] text-green-400">{successLabel}</span>
      )}
      {error && (
        <span className="text-[10px] text-red-400">{error}</span>
      )}
    </div>
  );
}
