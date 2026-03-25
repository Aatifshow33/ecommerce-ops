/**
 * Shopify pull-side reconciliation — Phase 19, expanded Phase 20.
 *
 * Compares local product state against the current Shopify product state
 * for already-linked products. Pure read — no writes, no audit logs,
 * no WorkflowRuns. Intended for explicit operator checks, not background polling.
 *
 * Compared fields (4 high-signal publishable fields):
 *   - title
 *   - price (targetPrice vs first-variant price, normalized to 2dp)
 *   - sku (product.sku vs first-variant sku, if remote variant exists)
 *   - product_type (product.category vs Shopify product_type, nullish-normalized)
 *
 * Status logic (2 dimensions: field diffs × local drift):
 *   - no diffs + no drift  → in_sync
 *   - no diffs + drift     → local_ahead  (local edit not yet pushed, fields currently match)
 *   - diffs + no drift     → remote_changed  (Shopify edited externally)
 *   - diffs + drift        → mismatch  (both sides diverged)
 */

import type { PrismaClient } from "@prisma/client";
import {
  type ShopifyClientConfig,
  ShopifyApiError,
  ShopifyCredentialsMissingError,
  getShopifyProduct,
} from "./shopify-client.js";
import {
  classifyShopifyVariantIntegrity,
  type ShopifyVariantIntegrity,
} from "../utils/shopify-variant-integrity.js";

// Re-export so the route only needs one import
export { ShopifyApiError, ShopifyCredentialsMissingError };

// ── Types ─────────────────────────────────────────────────────────────────────

export interface FieldDiff {
  field: string;
  local: string;
  remote: string;
}

export type ReconcileStatus =
  | "in_sync"        // all fields match, no local drift
  | "local_ahead"    // no field diffs, but local was edited after last successful sync
  | "remote_changed" // fields differ, no local drift — Shopify was changed externally
  | "mismatch";      // fields differ AND local was edited — both sides have diverged

export type RecommendedAction = "none" | "resync" | "inspect";

export interface ReconcileLocalSnapshot {
  title: string;
  price: string | null;      // normalized 2dp, null if targetPrice not set
  sku: string;
  productType: string | null;
}

export interface ReconcileRemoteSnapshot {
  title: string;
  price: string | null;      // normalized 2dp, null if no variant
  sku: string | null;
  productType: string | null;
  shopifyStatus: string;     // "active" | "draft" | "archived"
}

export interface ReconcileResult {
  productId: string;
  shopifyProductId: string;
  status: ReconcileStatus;
  /** Suggested operator action derived from status and local integrity */
  recommendedAction: RecommendedAction;
  /** true when the product was locally edited after the last successful sync */
  shopifyDrifted: boolean;
  /** Local Shopify variant-persistence integrity status */
  shopifyVariantIntegrity: ShopifyVariantIntegrity;
  diffs: FieldDiff[];
  /** ISO timestamp of when the remote fetch was performed */
  checkedAt: string;
  local: ReconcileLocalSnapshot;
  remote: ReconcileRemoteSnapshot;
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

function normalizePrice(raw: unknown): string | null {
  const n = parseFloat(String(raw ?? ""));
  return isNaN(n) ? null : n.toFixed(2);
}

export function isShopifyDrifted(
  shopifyProductId: string | null,
  updatedAt: Date | string,
  lastSuccessfulSyncCompletedAt: Date | string | null | undefined
): boolean {
  return Boolean(
    shopifyProductId &&
      lastSuccessfulSyncCompletedAt &&
      new Date(updatedAt) > new Date(lastSuccessfulSyncCompletedAt)
  );
}

/**
 * Derive reconcile status and recommended operator action from field-sync
 * state and local variant-persistence integrity.
 *
 * `status` reflects field comparison truth only (hasDiffs / shopifyDrifted).
 * `recommendedAction` is promoted from "none" to "resync" when local
 * variant-persistence integrity debt exists — even when fields appear in_sync.
 * Integrity debt never downgrades "inspect" to "resync".
 */
export function deriveReconcileOutcome(
  hasDiffs: boolean,
  shopifyDrifted: boolean,
  shopifyVariantIntegrity: ShopifyVariantIntegrity
): { status: ReconcileStatus; recommendedAction: RecommendedAction } {
  let status: ReconcileStatus;
  let recommendedAction: RecommendedAction;

  if (!hasDiffs && !shopifyDrifted) {
    status = "in_sync";
    recommendedAction = "none";
  } else if (!hasDiffs && shopifyDrifted) {
    status = "local_ahead";
    recommendedAction = "resync";
  } else if (hasDiffs && !shopifyDrifted) {
    status = "remote_changed";
    recommendedAction = "inspect";
  } else {
    status = "mismatch";
    recommendedAction = "inspect";
  }

  // Override: integrity debt promotes "none" → "resync". Never downgrades "inspect".
  const hasIntegrityDebt =
    shopifyVariantIntegrity !== null && shopifyVariantIntegrity !== "ok";
  if (hasIntegrityDebt && recommendedAction === "none") {
    recommendedAction = "resync";
  }

  return { status, recommendedAction };
}

// ── Service ───────────────────────────────────────────────────────────────────

export async function reconcileProduct(
  db: PrismaClient,
  productId: string,
  shopifyConfig: ShopifyClientConfig
): Promise<ReconcileResult> {
  // ── 1. Load local product (include variants for integrity check) ──────────
  const product = await db.product.findUnique({
    where: { id: productId },
    include: { variants: { select: { sku: true, shopifyVariantId: true } } },
  });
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

  // ── 3. Classify local variant-persistence integrity ───────────────────────
  const shopifyVariantIntegrity = classifyShopifyVariantIntegrity(
    product.shopifyProductId,
    product.variants,
    product.sku
  );

  // ── 4. Compute local drift from WorkflowRun history ───────────────────────
  // shopifyDrifted = true when product.updatedAt > completedAt of last successful sync.
  const lastSuccessRun = await db.workflowRun.findFirst({
    where: {
      workflowName: { in: ["product-publish", "product-resync"] },
      triggerRef: productId,
      status: "completed",
    },
    orderBy: { createdAt: "desc" },
    select: { completedAt: true },
  });

  const shopifyDrifted = isShopifyDrifted(
    product.shopifyProductId,
    product.updatedAt,
    lastSuccessRun?.completedAt
  );

  // ── 5. Fetch remote state (read-only Shopify GET) ─────────────────────────
  const remoteProduct = await getShopifyProduct(shopifyConfig, product.shopifyProductId);

  const checkedAt = new Date().toISOString();

  // ── 6. Normalize fields for comparison ────────────────────────────────────
  const localPrice  = normalizePrice(product.targetPrice);
  const remotePrice = normalizePrice(remoteProduct.firstVariantPrice);
  // product_type: treat null and "" as equivalent (we publish null as "")
  const localType  = product.category ?? "";
  const remoteType = remoteProduct.productType ?? "";

  // ── 7. Field-level diffs ──────────────────────────────────────────────────
  const diffs: FieldDiff[] = [];

  if (product.title !== remoteProduct.title) {
    diffs.push({ field: "title", local: product.title, remote: remoteProduct.title });
  }

  if (localPrice !== null && remotePrice !== null && localPrice !== remotePrice) {
    diffs.push({ field: "price", local: `$${localPrice}`, remote: `$${remotePrice}` });
  }

  // SKU: only compare when remote variant exists
  if (
    remoteProduct.firstVariantSku !== null &&
    product.sku !== remoteProduct.firstVariantSku
  ) {
    diffs.push({ field: "sku", local: product.sku, remote: remoteProduct.firstVariantSku });
  }

  // product_type: compare normalized; skip if both are effectively empty
  if ((localType !== "" || remoteType !== "") && localType !== remoteType) {
    diffs.push({
      field: "product_type",
      local: localType || "(none)",
      remote: remoteType || "(none)",
    });
  }

  // ── 8. Derive status + recommended action ─────────────────────────────────
  const hasDiffs = diffs.length > 0;

  const { status, recommendedAction } = deriveReconcileOutcome(
    hasDiffs,
    shopifyDrifted,
    shopifyVariantIntegrity
  );

  // ── 9. Build snapshots for operator visibility ────────────────────────────
  const local: ReconcileLocalSnapshot = {
    title: product.title,
    price: localPrice,
    sku: product.sku,
    productType: product.category,
  };

  const remote: ReconcileRemoteSnapshot = {
    title: remoteProduct.title,
    price: remotePrice,
    sku: remoteProduct.firstVariantSku,
    productType: remoteProduct.productType || null,
    shopifyStatus: remoteProduct.shopifyStatus,
  };

  return {
    productId: product.id,
    shopifyProductId: product.shopifyProductId,
    status,
    recommendedAction,
    shopifyDrifted,
    shopifyVariantIntegrity,
    diffs,
    checkedAt,
    local,
    remote,
  };
}
