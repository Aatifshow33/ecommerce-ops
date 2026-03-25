/**
 * Pure helpers for publish operator state in the web UI — Phase 60.
 *
 * Centralizes the publish-surface meaning that was scattered inline in
 * ProductPublishButton.tsx so the component only renders pre-derived state.
 *
 * No "use server", no next/cache, no React — this file must stay pure.
 *
 * Composes deriveVariantIntegrityUiState from reconcile-map.ts rather than
 * duplicating the integrity logic.  Reconcile-check semantics (post-click
 * state from "Check Shopify") remain owned by reconcile-map.ts.
 */

import { deriveVariantIntegrityUiState } from "./reconcile-map";
import type { LastPublishRun } from "./api";
import type { ShopifyVariantIntegrity } from "@ecommerce-ops/shared";

/** Canonical operator-facing state for the publish surface of a single product row. */
export interface PublishOperatorState {
  /** true when the product has a shopifyProductId (linked to Shopify) */
  isPublished: boolean;

  // ── Published-path fields ──────────────────────────────────────────────────

  /** true when lastPublishRun.status === "failed" on a published product */
  lastRunFailed: boolean;
  /**
   * Tooltip text for the "last sync failed" badge.
   * Always a string when lastRunFailed is true; null otherwise.
   */
  lastSyncFailedTooltip: string | null;
  /** true when the product has local changes after the last successful Shopify sync */
  showOutOfSync: boolean;
  /**
   * true when the operator should see prominent orange "needs action" styling.
   * Covers both shopifyDrifted and lastRunFailed so the sync button is visually promoted.
   */
  needsAction: boolean;

  // ── Variant integrity (published path only) ────────────────────────────────

  /** true when shopifyVariantIntegrity represents unresolved debt */
  showVariantUnlinkedWarning: boolean;
  /** Tooltip for the variant-unlinked badge; null when no debt */
  variantWarningTooltip: string | null;

  // ── Unpublished-path fields ────────────────────────────────────────────────

  /**
   * true when lastPublishRun.status === "failed" on an *unpublished* product
   * (i.e. a prior publish attempt failed before any Shopify link was established).
   */
  hadFailedAttempt: boolean;
  /**
   * Tooltip text for the "prev attempt failed" hint.
   * Always a string when hadFailedAttempt is true; null otherwise.
   */
  prevAttemptTooltip: string | null;
}

/**
 * Derives the canonical publish operator state for a single product row.
 *
 * Pure function — accepts the product summary fields that carry publish-surface
 * meaning and returns the minimal operator-facing state consumed by
 * ProductPublishButton.  The component renders; this function decides.
 */
export function derivePublishOperatorState(input: {
  shopifyProductId: string | null;
  lastPublishRun: LastPublishRun | null;
  shopifyDrifted: boolean;
  shopifyVariantIntegrity: ShopifyVariantIntegrity;
}): PublishOperatorState {
  const { shopifyProductId, lastPublishRun, shopifyDrifted, shopifyVariantIntegrity } = input;
  const isPublished = shopifyProductId !== null;
  const runFailed = lastPublishRun?.status === "failed";

  // Variant integrity — composed from the canonical reconcile-map helper
  const { showVariantUnlinkedWarning, warningTooltip } = deriveVariantIntegrityUiState(
    shopifyVariantIntegrity
  );

  // Published-path: sync run failure + drift both promote the sync button
  const lastRunFailed = isPublished && runFailed;
  const needsAction = shopifyDrifted || lastRunFailed;
  const lastSyncFailedTooltip = lastRunFailed
    ? (lastPublishRun?.errorMessage ?? "Last sync attempt failed")
    : null;

  // Unpublished-path: prior publish attempt failure (different semantic from sync failure)
  const hadFailedAttempt = !isPublished && runFailed;
  const prevAttemptTooltip = hadFailedAttempt
    ? (lastPublishRun?.errorMessage ?? "Previous attempt failed")
    : null;

  return {
    isPublished,
    lastRunFailed,
    lastSyncFailedTooltip,
    showOutOfSync: shopifyDrifted,
    needsAction,
    showVariantUnlinkedWarning,
    variantWarningTooltip: warningTooltip,
    hadFailedAttempt,
    prevAttemptTooltip,
  };
}
