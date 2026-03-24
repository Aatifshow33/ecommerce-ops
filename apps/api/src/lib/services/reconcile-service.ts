/**
 * Shopify pull-side reconciliation — Phase 19.
 *
 * Compares local product state against the current Shopify product state
 * for already-linked products. Pure read — no writes, no audit logs,
 * no WorkflowRuns. Intended for explicit operator checks, not background polling.
 *
 * Compared fields (minimal, high-signal):
 *   - title
 *   - price (local targetPrice vs Shopify first-variant price, normalized to 2dp)
 */

import type { PrismaClient } from "@prisma/client";
import {
  type ShopifyClientConfig,
  type ShopifyRemoteProduct,
  ShopifyApiError,
  ShopifyCredentialsMissingError,
  getShopifyProduct,
} from "./shopify-client.js";

// Re-export so the route only needs one import
export { ShopifyApiError, ShopifyCredentialsMissingError };

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FieldDiff {
  field: string;
  local: string;
  remote: string;
}

export type ReconcileStatus =
  | "in_sync"   // all compared fields match
  | "mismatch"; // one or more fields differ

export interface ReconcileResult {
  productId: string;
  shopifyProductId: string;
  status: ReconcileStatus;
  diffs: FieldDiff[];
  /** ISO timestamp of when the remote fetch was performed */
  checkedAt: string;
  /** Snapshot of remote values for operator visibility */
  remote: Pick<ShopifyRemoteProduct, "title" | "firstVariantPrice" | "shopifyStatus">;
}

// ── Gate error ────────────────────────────────────────────────────────────────

export class ReconcileGateError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(reason);
    this.name = "ReconcileGateError";
    this.reason = reason;
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Normalize a price value to a 2-decimal-place string for comparison.
 * Returns null if the value is missing or unparseable.
 */
function normalizePrice(raw: unknown): string | null {
  const n = parseFloat(String(raw ?? ""));
  return isNaN(n) ? null : n.toFixed(2);
}

// ── Service ───────────────────────────────────────────────────────────────────

/**
 * Fetch and compare local product data against the current Shopify remote state.
 *
 * Flow:
 *   1. Load local product — notFound if missing
 *   2. Gate: product must have shopifyProductId (ReconcileGateError if not linked)
 *   3. Fetch remote product from Shopify (GET — read only)
 *   4. Compare title and price
 *   5. Return ReconcileResult with status and any field diffs
 *
 * Throws ShopifyApiError if the remote fetch fails (e.g. bad token, deleted product).
 * Does NOT write anything — no audit log, no WorkflowRun.
 */
export async function reconcileProduct(
  db: PrismaClient,
  productId: string,
  shopifyConfig: ShopifyClientConfig
): Promise<ReconcileResult> {
  // ── 1. Load local product ──────────────────────────────────────────────────
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) {
    return Promise.reject(
      Object.assign(new Error("Product not found"), { notFound: true })
    );
  }

  // ── 2. Gate: must be Shopify-linked ───────────────────────────────────────
  if (!product.shopifyProductId) {
    throw new ReconcileGateError(
      "Product is not linked to Shopify — publish first before checking reconciliation."
    );
  }

  // ── 3. Fetch remote state ─────────────────────────────────────────────────
  const remote = await getShopifyProduct(shopifyConfig, product.shopifyProductId);

  const checkedAt = new Date().toISOString();

  // ── 4. Compare high-signal fields ─────────────────────────────────────────
  const diffs: FieldDiff[] = [];

  // Title comparison (exact string match)
  if (product.title !== remote.title) {
    diffs.push({
      field: "title",
      local: product.title,
      remote: remote.title,
    });
  }

  // Price comparison (normalized to 2dp — avoids "29.99" vs "29.9900" false diffs)
  const localPrice = normalizePrice(product.targetPrice);
  const remotePrice = normalizePrice(remote.firstVariantPrice);
  if (localPrice !== null && remotePrice !== null && localPrice !== remotePrice) {
    diffs.push({
      field: "price",
      local: `$${localPrice}`,
      remote: `$${remotePrice}`,
    });
  }

  // ── 5. Return result ───────────────────────────────────────────────────────
  return {
    productId: product.id,
    shopifyProductId: product.shopifyProductId,
    status: diffs.length === 0 ? "in_sync" : "mismatch",
    diffs,
    checkedAt,
    remote: {
      title: remote.title,
      firstVariantPrice: remote.firstVariantPrice,
      shopifyStatus: remote.shopifyStatus,
    },
  };
}
