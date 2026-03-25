/**
 * Pure helpers for the web reconcile contract — Phase 48.
 *
 * Extracted from actions.ts and ProductPublishButton.tsx so the mapping
 * and display predicate logic can be tested with tsx + node:assert
 * without requiring Next.js infrastructure or a DOM environment.
 *
 * No "use server", no next/cache, no React — this file must stay pure.
 *
 * Phase 49: ShopifyVariantIntegrity, ReconcileStatus, RecommendedAction,
 * ReconcileFieldDiff, ReconcileLocalSnapshot, and ReconcileRemoteSnapshot
 * are now imported from @ecommerce-ops/shared (canonical shared definitions).
 * Local duplicate type declarations have been removed.
 */

import { RECONCILE_CONTRACT_ERROR_CODE } from "@ecommerce-ops/shared";
import type {
  ShopifyVariantIntegrity,
  ReconcileStatus,
  RecommendedAction,
  ReconcileFieldDiff,
  ReconcileLocalSnapshot,
  ReconcileRemoteSnapshot,
  ReconcileContractErrorCode,
} from "@ecommerce-ops/shared";

export type {
  ShopifyVariantIntegrity,
  ReconcileStatus,
  RecommendedAction,
  ReconcileFieldDiff,
  ReconcileLocalSnapshot,
  ReconcileRemoteSnapshot,
};

export interface ReconcileMappedData {
  success: true;
  status: ReconcileStatus;
  recommendedAction: RecommendedAction;
  shopifyDrifted: boolean;
  shopifyVariantIntegrity: ShopifyVariantIntegrity;
  diffs: ReconcileFieldDiff[];
  local: ReconcileLocalSnapshot;
  remote: ReconcileRemoteSnapshot;
  checkedAt: string;
  shopifyProductId: string;
}

/**
 * Map raw API response data into the typed web reconcile contract.
 * Called by checkReconciliationAction; extracted here for testability.
 */
export function mapCheckReconcileApiData(d: {
  status: string;
  recommendedAction: string;
  shopifyDrifted?: boolean;
  shopifyVariantIntegrity?: ShopifyVariantIntegrity;
  diffs?: ReconcileFieldDiff[];
  local: ReconcileLocalSnapshot;
  remote: ReconcileRemoteSnapshot;
  checkedAt?: string;
  shopifyProductId?: string;
}): ReconcileMappedData {
  return {
    success: true,
    status: d.status as ReconcileStatus,
    recommendedAction: d.recommendedAction as RecommendedAction,
    shopifyDrifted: d.shopifyDrifted ?? false,
    shopifyVariantIntegrity: d.shopifyVariantIntegrity ?? null,
    diffs: d.diffs ?? [],
    local: d.local,
    remote: d.remote,
    checkedAt: d.checkedAt ?? "",
    shopifyProductId: d.shopifyProductId ?? "",
  };
}

/** Canonical presentation state for a variant integrity value. */
export interface VariantIntegrityUiState {
  /** True when shopifyVariantIntegrity represents unresolved debt. */
  hasIntegrityDebt: boolean;
  /** True when the operator must see the variant-unlinked warning. */
  showVariantUnlinkedWarning: boolean;
  /** Tooltip text for the variant-unlinked warning, or null when there is no debt. */
  warningTooltip: string | null;
}

/**
 * Derives the canonical presentation state for a variant integrity value.
 * Single owner of the "is this debt the operator must see?" decision.
 * Used by deriveReconcileOperatorState (reconcile result path) and the
 * published-product badge path in ProductPublishButton.
 */
export function deriveVariantIntegrityUiState(
  integrity: ShopifyVariantIntegrity | undefined
): VariantIntegrityUiState {
  if (integrity === "no_variant_row") {
    return {
      hasIntegrityDebt: true,
      showVariantUnlinkedWarning: true,
      warningTooltip: "No local variant row — resync to restore variant linking",
    };
  }
  if (integrity === "missing_shopify_variant_id") {
    return {
      hasIntegrityDebt: true,
      showVariantUnlinkedWarning: true,
      warningTooltip: "Variant row exists but shopifyVariantId is missing — resync to restore",
    };
  }
  return {
    hasIntegrityDebt: false,
    showVariantUnlinkedWarning: false,
    warningTooltip: null,
  };
}

/**
 * Returns true when the integrity value represents unresolved debt.
 * Thin wrapper around deriveVariantIntegrityUiState for callsites that
 * only need the boolean.
 */
export function shouldShowVariantUnlinkedWarning(
  integrity: ShopifyVariantIntegrity | undefined
): boolean {
  return deriveVariantIntegrityUiState(integrity).showVariantUnlinkedWarning;
}

/**
 * Internal mapping from ReconcileStatus to display tokens.
 * Kept here so ProductPublishButton only renders — it never decides colors/labels.
 */
const STATUS_META: Record<
  ReconcileStatus,
  { icon: string; label: string; color: string }
> = {
  in_sync:        { icon: "✓", label: "in sync",         color: "text-green-500/70" },
  local_ahead:    { icon: "△", label: "local ahead",     color: "text-blue-400/80"  },
  remote_changed: { icon: "⚡", label: "Shopify changed", color: "text-orange-400"   },
  mismatch:       { icon: "⚠", label: "mismatch",        color: "text-orange-400"   },
};

/**
 * Operator-facing action hints shown below the reconcile status line.
 * `null` for "none" means no visible hint — must not imply "nothing to do"
 * when integrity debt is present (debt is shown via its own warning line).
 */
export const ACTION_HINT_MAP = {
  none: null,
  resync: "Push local changes to Shopify",
  inspect: "Review diffs before resyncing",
} as const;

/**
 * Canonical operator-facing state derived from a mapped reconcile result.
 * Single source of truth for warning visibility, action hints, and no-action truth
 * in the web UI layer.
 */
export interface ReconcileOperatorState {
  recommendedAction: RecommendedAction;
  /** Operator-visible action hint text, or null when no hint should appear. */
  actionHint: string | null;
  /** True when integrity debt exists and the operator must see the unlinked warning. */
  showVariantUnlinkedWarning: boolean;
  /** True when shopifyVariantIntegrity represents unresolved debt (same as showVariantUnlinkedWarning; explicit for callsite clarity). */
  hasIntegrityDebt: boolean;
  /** True only when recommendedAction is "none" AND there is no integrity debt — i.e. genuinely nothing for the operator to do. */
  isNoActionState: boolean;
}

/**
 * Derives the canonical operator-facing state from a mapped reconcile result.
 * Consumed by ReconcileDisplay in ProductPublishButton.
 */
export function deriveReconcileOperatorState(
  result: Pick<ReconcileMappedData, "recommendedAction" | "shopifyVariantIntegrity">
): ReconcileOperatorState {
  const { showVariantUnlinkedWarning, hasIntegrityDebt } = deriveVariantIntegrityUiState(
    result.shopifyVariantIntegrity
  );
  const actionHint = ACTION_HINT_MAP[result.recommendedAction];
  const isNoActionState = result.recommendedAction === "none" && !showVariantUnlinkedWarning;
  return {
    recommendedAction: result.recommendedAction,
    actionHint,
    showVariantUnlinkedWarning,
    hasIntegrityDebt,
    isNoActionState,
  };
}

/** Operator-facing UI state for a reconcile action error result. */
export interface ReconcileErrorUiState {
  /** Operator-facing message describing the failure. */
  message: string;
  /** True when the error is specifically a reconcile contract violation, not a transient failure. */
  isContractViolation: boolean;
}

/**
 * Derives the operator-facing UI state for a reconcile action error.
 * Distinguishes contract violations (deterministic, needs investigation) from
 * generic / transient failures (can retry).
 */
export function deriveReconcileErrorUiState(result: {
  error: string;
  code?: ReconcileContractErrorCode;
}): ReconcileErrorUiState {
  if (result.code === RECONCILE_CONTRACT_ERROR_CODE) {
    return {
      isContractViolation: true,
      message: "Unexpected API response — contact support",
    };
  }
  return {
    isContractViolation: false,
    message: "remote check failed",
  };
}

/**
 * Full reconcile-check presentation state for the web UI.
 * Discriminated by `kind` so the component can branch once cleanly.
 */
export type ReconcileCheckUiState =
  | { kind: "idle" }
  | {
      kind: "success";
      diffs: ReconcileFieldDiff[];
      /** Pre-computed from deriveReconcileOperatorState. */
      recommendedAction: RecommendedAction;
      actionHint: string | null;
      showVariantUnlinkedWarning: boolean;
      /** Tooltip for the variant-unlinked warning, or null when no debt. */
      warningTooltip: string | null;
      hasIntegrityDebt: boolean;
      isNoActionState: boolean;
      /** Reconcile status icon character (e.g. "✓", "△"). */
      statusIcon: string;
      /** Operator-readable status label (e.g. "in sync"). */
      statusLabel: string;
      /** Tailwind color class for the status line (e.g. "text-green-500/70"). */
      statusColor: string;
    }
  | {
      kind: "error";
      /** Raw error string — used as tooltip title. */
      errorTitle: string;
      /** Pre-computed from deriveReconcileErrorUiState. */
      errorMessage: string;
      isContractViolation: boolean;
      /** Tailwind color class for the error line. */
      errorToneClass: string;
    };

/**
 * Derives the full canonical reconcile-check presentation state.
 * Composes deriveReconcileOperatorState (success path) and
 * deriveReconcileErrorUiState (error path) into one seam.
 * Accepts ReconcileMappedData | error shape | null to avoid a
 * circular import with actions.ts.
 */
export function deriveReconcileCheckUiState(
  result:
    | ReconcileMappedData
    | { error: string; code?: ReconcileContractErrorCode }
    | null
    | undefined
): ReconcileCheckUiState {
  if (result == null) {
    return { kind: "idle" };
  }
  if ("error" in result) {
    const { message: errorMessage, isContractViolation } = deriveReconcileErrorUiState(result);
    return {
      kind: "error",
      errorTitle: result.error,
      errorMessage,
      isContractViolation,
      errorToneClass: isContractViolation ? "text-orange-400/70" : "text-red-400/60",
    };
  }
  const { actionHint, showVariantUnlinkedWarning, hasIntegrityDebt, isNoActionState, recommendedAction } =
    deriveReconcileOperatorState(result);
  const { warningTooltip } = deriveVariantIntegrityUiState(result.shopifyVariantIntegrity);
  const { icon: statusIcon, label: statusLabel, color: statusColor } = STATUS_META[result.status];
  return {
    kind: "success",
    diffs: result.diffs,
    recommendedAction,
    actionHint,
    showVariantUnlinkedWarning,
    warningTooltip,
    hasIntegrityDebt,
    isNoActionState,
    statusIcon,
    statusLabel,
    statusColor,
  };
}
