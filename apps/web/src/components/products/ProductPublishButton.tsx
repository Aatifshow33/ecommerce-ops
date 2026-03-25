"use client";

import { useState, useTransition } from "react";
import {
  publishProductAction,
  resyncProductAction,
  checkReconciliationAction,
  type CheckReconcileResult,
} from "../../lib/actions";
import {
  deriveVariantIntegrityUiState,
  deriveReconcileOperatorState,
  deriveReconcileErrorUiState,
} from "../../lib/reconcile-map";
import type { LastPublishRun } from "../../lib/api";

interface Props {
  productId: string;
  productStatus: string;
  targetPrice: string | null;
  shopifyProductId: string | null;
  lastPublishRun: LastPublishRun | null;
  lastSuccessfulPublishAt: string | null;
  shopifyDrifted: boolean;
  shopifyVariantIntegrity: "ok" | "no_variant_row" | "missing_shopify_variant_id" | null;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── Reconcile display sub-component ──────────────────────────────────────────

const STATUS_META = {
  in_sync:        { icon: "✓", label: "in sync",              color: "text-green-500/70" },
  local_ahead:    { icon: "△", label: "local ahead",          color: "text-blue-400/80"  },
  remote_changed: { icon: "⚡", label: "Shopify changed",      color: "text-orange-400"   },
  mismatch:       { icon: "⚠", label: "mismatch",             color: "text-orange-400"   },
} as const;

function ReconcileDisplay({
  result,
}: {
  result: Extract<import("../../lib/actions").CheckReconcileResult, { success: true }>;
}) {
  const meta = STATUS_META[result.status];
  const { actionHint, showVariantUnlinkedWarning } = deriveReconcileOperatorState(result);

  return (
    <div className="flex flex-col gap-0.5 pt-0.5">
      <span className={`text-[9px] font-medium ${meta.color}`}>
        {meta.icon} {meta.label}
      </span>
      {result.diffs.map((d) => (
        <span
          key={d.field}
          className="text-[9px] text-[#8b8fa8]"
          title={`Local: ${d.local} · Shopify: ${d.remote}`}
        >
          <span className="text-[#555a75]">{d.field}</span>{" "}
          <span className="text-[#8b8fa8]">{d.local}</span>
          {" → "}
          <span className="text-orange-400/80">{d.remote}</span>
        </span>
      ))}
      {actionHint && (
        <span className="text-[9px] text-[#555a75] italic">{actionHint}</span>
      )}
      {showVariantUnlinkedWarning && (
        <span
          className="text-[9px] text-yellow-400/80"
          title={
            result.shopifyVariantIntegrity === "no_variant_row"
              ? "No local variant row — resync to restore variant linking"
              : "Variant row exists but shopifyVariantId is missing — resync to restore"
          }
        >
          ⚠ variant unlinked
        </span>
      )}
    </div>
  );
}

export function ProductPublishButton({
  productId,
  productStatus,
  targetPrice,
  shopifyProductId,
  lastPublishRun,
  lastSuccessfulPublishAt,
  shopifyDrifted,
  shopifyVariantIntegrity,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successLabel, setSuccessLabel] = useState<string | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [reconcileResult, setReconcileResult] = useState<CheckReconcileResult | null>(null);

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
        setSuccessLabel("Published!");
        setTimeout(() => setSuccessLabel(null), 3000);
      }
    });
  }

  function handleResync() {
    setError(null);
    setSuccessLabel(null);
    setReconcileResult(null);
    startTransition(async () => {
      const result = await resyncProductAction(productId);
      if ("error" in result) {
        setError(result.error);
        setTimeout(() => setError(null), 4000);
      } else {
        setSuccessLabel("Synced!");
        setTimeout(() => setSuccessLabel(null), 3000);
      }
    });
  }

  async function handleCheck() {
    setReconcileResult(null);
    setError(null);
    setIsReconciling(true);
    const result = await checkReconciliationAction(productId);
    setIsReconciling(false);
    setReconcileResult(result);
    // Auto-clear in_sync result after 8s; keep mismatches visible
    if ("success" in result && result.status === "in_sync") {
      setTimeout(() => setReconcileResult(null), 8000);
    }
  }

  // ── Published: has Shopify ID ─────────────────────────────────────────────
  if (shopifyProductId) {
    const lastRunFailed = lastPublishRun?.status === "failed";
    // Sync button is prominent (orange border) when the operator should act
    const needsAction = shopifyDrifted || lastRunFailed;
    const reconcileError: Extract<CheckReconcileResult, { error: string }> | null =
      reconcileResult !== null && "error" in reconcileResult ? reconcileResult : null;
    const reconcileErrorUiState = reconcileError
      ? deriveReconcileErrorUiState(reconcileError)
      : null;
    const syncBtnClass = needsAction
      ? "rounded border border-orange-500/50 px-2 py-0.5 text-[10px] font-medium text-orange-400 hover:border-orange-400 hover:text-orange-300 disabled:opacity-50"
      : "text-[10px] text-[#8b8fa8] hover:text-white disabled:opacity-50";

    return (
      <div className="flex flex-col items-start gap-0.5">
        <span className="rounded bg-green-900/40 px-1.5 py-0.5 font-mono text-[10px] text-green-400">
          {shopifyProductId}
        </span>
        {lastSuccessfulPublishAt && (
          <span
            className="text-[9px] text-[#555a75]"
            title={`Last successful publish: ${formatDate(lastSuccessfulPublishAt)}`}
          >
            published {formatDate(lastSuccessfulPublishAt)}
          </span>
        )}
        {shopifyDrifted && (
          <span
            className="rounded bg-orange-900/30 px-1 py-0.5 text-[9px] font-medium text-orange-400"
            title="Product was changed locally after the last successful Shopify sync"
          >
            out of sync
          </span>
        )}
        {lastRunFailed && (
          <span
            className="text-[9px] text-orange-400/60"
            title={lastPublishRun?.errorMessage ?? "Last sync attempt failed"}
          >
            last sync failed
          </span>
        )}
        {deriveVariantIntegrityUiState(shopifyVariantIntegrity).showVariantUnlinkedWarning && (
          <span
            className="rounded bg-yellow-900/30 px-1 py-0.5 text-[9px] font-medium text-yellow-400"
            title={
              shopifyVariantIntegrity === "no_variant_row"
                ? "No local variant row — resync to restore variant linking"
                : "Variant row exists but shopifyVariantId is missing — resync to restore"
            }
          >
            variant unlinked
          </span>
        )}
        <button
          onClick={handleResync}
          disabled={isPending || isReconciling}
          className={syncBtnClass}
        >
          {isPending ? "Syncing…" : "Sync to Shopify"}
        </button>
        <button
          onClick={handleCheck}
          disabled={isPending || isReconciling}
          className="text-[10px] text-[#555a75] hover:text-[#8b8fa8] disabled:opacity-40"
        >
          {isReconciling ? "Checking…" : "Check Shopify"}
        </button>
        {/* Reconcile result */}
        {reconcileError && reconcileErrorUiState && (
          <span
            className={`text-[9px] ${reconcileErrorUiState.isContractViolation ? "text-orange-400/70" : "text-red-400/60"}`}
            title={reconcileError.error}
          >
            {reconcileErrorUiState.message}
          </span>
        )}
        {reconcileResult && "success" in reconcileResult && (
          <ReconcileDisplay result={reconcileResult} />
        )}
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
  const hadFailedAttempt = lastPublishRun?.status === "failed";

  return (
    <div className="flex flex-col items-start gap-0.5">
      <button
        onClick={handlePublish}
        disabled={isPending}
        className="rounded border border-indigo-500/40 px-2 py-0.5 text-[10px] font-medium text-indigo-400 hover:border-indigo-400 hover:text-indigo-300 disabled:opacity-50"
      >
        {isPending ? "Publishing…" : "Publish to Shopify"}
      </button>
      {hadFailedAttempt && !isPending && !error && (
        <span
          className="text-[9px] text-[#555a75]"
          title={lastPublishRun?.errorMessage ?? "Previous attempt failed"}
        >
          prev attempt failed
        </span>
      )}
      {successLabel && (
        <span className="text-[10px] text-green-400">{successLabel}</span>
      )}
      {error && (
        <span className="text-[10px] text-red-400">{error}</span>
      )}
    </div>
  );
}
