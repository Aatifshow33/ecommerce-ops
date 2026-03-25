/**
 * Pure helpers for the web reconcile contract — Phase 48.
 *
 * Extracted from actions.ts and ProductPublishButton.tsx so the mapping
 * and display predicate logic can be tested with tsx + node:assert
 * without requiring Next.js infrastructure or a DOM environment.
 *
 * No "use server", no next/cache, no React — this file must stay pure.
 */

export type ShopifyVariantIntegrity =
  | "ok"
  | "no_variant_row"
  | "missing_shopify_variant_id"
  | null;

export type ReconcileStatus =
  | "in_sync"
  | "local_ahead"
  | "remote_changed"
  | "mismatch";

export type RecommendedAction = "none" | "resync" | "inspect";

export interface ReconcileMappedData {
  success: true;
  status: ReconcileStatus;
  recommendedAction: RecommendedAction;
  shopifyDrifted: boolean;
  shopifyVariantIntegrity: ShopifyVariantIntegrity;
  diffs: Array<{ field: string; local: string; remote: string }>;
  local: { title: string; price: string | null; sku: string; productType: string | null };
  remote: {
    title: string;
    price: string | null;
    sku: string | null;
    productType: string | null;
    shopifyStatus: string;
  };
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
  diffs?: Array<{ field: string; local: string; remote: string }>;
  local: { title: string; price: string | null; sku: string; productType: string | null };
  remote: {
    title: string;
    price: string | null;
    sku: string | null;
    productType: string | null;
    shopifyStatus: string;
  };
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

/**
 * Returns true when the integrity value represents unresolved debt that
 * the operator must see as a warning. Used by ReconcileDisplay and the
 * published-product badge in ProductPublishButton.
 */
export function shouldShowVariantUnlinkedWarning(
  integrity: ShopifyVariantIntegrity | undefined
): boolean {
  return (
    integrity === "no_variant_row" ||
    integrity === "missing_shopify_variant_id"
  );
}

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
