/**
 * Product publish service — Phase 10.
 *
 * Owns ALL business logic for publishing an internal product to Shopify.
 * Route handlers are thin and delegate here entirely.
 *
 * Safety guarantees:
 *   - Product is only marked published when Shopify call succeeds.
 *   - Internal product record is NOT modified on any failure path.
 *   - Every publish attempt (success or failure) is captured in audit logs.
 *   - Every publish flow is wrapped in a WorkflowRun for dashboard visibility.
 *
 * Approval gate (checked before any Shopify call):
 *   - Product must exist.
 *   - Product status must be "active".
 *   - Product must have a non-null targetPrice (required for Shopify variant).
 */

import type { PrismaClient, Product } from "@prisma/client";
import { writeAudit } from "../utils/audit.js";
import { createRun, completeRun, failRun } from "../utils/workflow.js";
import {
  type ShopifyClientConfig,
  ShopifyApiError,
  ShopifyCredentialsMissingError,
  createShopifyProduct,
  updateShopifyProduct,
} from "./shopify-client.js";

// ── Error types ───────────────────────────────────────────────────────────────

/** Thrown when the product fails the publish approval gate. */
export class PublishGateError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(`Product failed publish gate: ${reason}`);
    this.name = "PublishGateError";
    this.reason = reason;
  }
}

// Re-export so route handlers only need to import from this module
export { ShopifyApiError, ShopifyCredentialsMissingError };

// ── Approval gate ─────────────────────────────────────────────────────────────

/**
 * Validate that a product meets all pre-conditions for publishing.
 * Throws PublishGateError with a descriptive reason if any check fails.
 */
function assertPublishReady(product: Product): void {
  if (product.status !== "active") {
    throw new PublishGateError(
      `Product status is "${product.status}" — only "active" products can be published to Shopify. ` +
        `Set the product status to "active" before publishing.`
    );
  }

  if (product.targetPrice == null) {
    throw new PublishGateError(
      "Product has no targetPrice — a price is required to create a Shopify variant. " +
        "Set targetPrice before publishing."
    );
  }
}

// ── Publish service ───────────────────────────────────────────────────────────

export interface PublishProductResult {
  product: Product;
  shopifyProductId: string;
  shopifyVariantId: string | null;
  /** true = new Shopify product created; false = existing product updated */
  created: boolean;
}

/**
 * Publish or re-publish a product to Shopify.
 *
 * Flow:
 *   1. Load product — 404 if missing
 *   2. Approval gate — 422 (PublishGateError) if fails
 *   3. Create WorkflowRun
 *   4. Audit: publish_attempt
 *   5. Call Shopify (create if no shopifyProductId, update if already has one)
 *   6a. Success → persist shopifyProductId, audit publish_success, completeRun
 *   6b. Failure → leave product unchanged, audit publish_failure, failRun, rethrow
 */
export async function publishProduct(
  db: PrismaClient,
  productId: string,
  shopifyConfig: ShopifyClientConfig
): Promise<PublishProductResult> {
  // ── 1. Load product ────────────────────────────────────────────────────────
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) return Promise.reject(Object.assign(new Error("Product not found"), { notFound: true }));

  // ── 2. Approval gate ───────────────────────────────────────────────────────
  assertPublishReady(product);

  // ── 3. WorkflowRun ─────────────────────────────────────────────────────────
  const run = await createRun(db, "product-publish", "manual", productId);

  // ── 4. Audit: attempt ─────────────────────────────────────────────────────
  await writeAudit({
    db,
    entityType: "product",
    entityId: product.id,
    action: "update",
    actorType: "system",
    actorRef: "shopify-publish",
    before: {
      status: product.status,
      shopifyProductId: product.shopifyProductId,
    },
    after: { publishAttempt: true, existingShopifyId: product.shopifyProductId },
  });

  const payload = {
    title: product.title,
    sku: product.sku,
    price: String(product.targetPrice), // Decimal → string for Shopify
    body_html: null,
    vendor: null,
    product_type: product.category ?? null,
  };

  const isUpdate = product.shopifyProductId != null;

  try {
    // ── 5. Shopify call ──────────────────────────────────────────────────────
    const result = isUpdate
      ? await updateShopifyProduct(shopifyConfig, product.shopifyProductId!, payload)
      : await createShopifyProduct(shopifyConfig, payload);

    // ── 6a. Success: persist identifiers ────────────────────────────────────
    const updated = await db.product.update({
      where: { id: product.id },
      data: { shopifyProductId: result.shopifyProductId },
    });

    // Persist shopifyVariantId to the matching ProductVariant (by productId + sku).
    // updateMany is a no-op if no variant with this SKU exists — intentionally non-fatal.
    if (result.shopifyVariantId) {
      await db.productVariant.updateMany({
        where: { productId: product.id, sku: product.sku },
        data: { shopifyVariantId: result.shopifyVariantId },
      });
    }

    await writeAudit({
      db,
      entityType: "product",
      entityId: updated.id,
      action: "update",
      actorType: "system",
      actorRef: "shopify-publish",
      before: { shopifyProductId: product.shopifyProductId },
      after: {
        shopifyProductId: result.shopifyProductId,
        shopifyVariantId: result.shopifyVariantId,
        publishSuccess: true,
      },
    });

    await completeRun(db, run.id);

    return {
      product: updated,
      shopifyProductId: result.shopifyProductId,
      shopifyVariantId: result.shopifyVariantId,
      created: !isUpdate,
    };
  } catch (e) {
    // ── 6b. Failure: product unchanged, log, rethrow ─────────────────────────
    const errorMessage = e instanceof Error ? e.message : String(e);

    await writeAudit({
      db,
      entityType: "product",
      entityId: product.id,
      action: "update",
      actorType: "system",
      actorRef: "shopify-publish",
      before: { shopifyProductId: product.shopifyProductId },
      after: { publishFailure: true, error: errorMessage },
    });

    await failRun(db, run.id, errorMessage);

    throw e;
  }
}
