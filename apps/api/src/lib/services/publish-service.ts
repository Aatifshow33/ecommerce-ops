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
  formatShopifyError,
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

// ── Resync gate ───────────────────────────────────────────────────────────────

/**
 * Validate that an already-published product is eligible for resync.
 * Distinct from assertPublishReady: the product MUST already be Shopify-linked.
 */
function assertResyncReady(product: Product): void {
  if (!product.shopifyProductId) {
    throw new PublishGateError(
      "Product is not linked to Shopify — use the publish flow for the first publish."
    );
  }
  if (product.status !== "active") {
    throw new PublishGateError(
      `Product status is "${product.status}" — only active products can be synced to Shopify.`
    );
  }
  if (product.targetPrice == null) {
    throw new PublishGateError(
      "Product has no targetPrice — set a price before syncing to Shopify."
    );
  }
}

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

  // When updating an existing Shopify product, look up the persisted variant ID
  // so the update targets the exact variant — same contract as resyncProduct.
  // If null (no ProductVariant row yet), updateShopifyProduct falls back to
  // positional matching. This is intentional: the upsert on success will create
  // the row so all subsequent updates use explicit targeting.
  const variantRow = isUpdate
    ? await db.productVariant.findFirst({
        where: { productId: product.id, sku: product.sku },
        select: { shopifyVariantId: true },
      })
    : null;

  try {
    // ── 5. Shopify call ──────────────────────────────────────────────────────
    const result = isUpdate
      ? await updateShopifyProduct(shopifyConfig, product.shopifyProductId!, payload, variantRow?.shopifyVariantId ?? null)
      : await createShopifyProduct(shopifyConfig, payload);

    // ── 6a. Success: persist identifiers ────────────────────────────────────
    const updated = await db.product.update({
      where: { id: product.id },
      data: { shopifyProductId: result.shopifyProductId },
    });

    // Persist shopifyVariantId via upsert so it is always stored after a successful
    // Shopify call — even when no ProductVariant row existed before (e.g. products
    // that use product.sku as the single variant without a separate variant row).
    // Without this, variantRow would always be null and every subsequent update
    // would silently fall back to positional matching instead of explicit targeting.
    //
    // Positional fallback (null shopifyVariantId passed to updateShopifyProduct) is
    // intentional only for the very first update before this row is created.
    if (result.shopifyVariantId) {
      await db.productVariant.upsert({
        where: { sku: product.sku },
        update: { shopifyVariantId: result.shopifyVariantId },
        create: {
          productId: product.id,
          sku: product.sku,
          shopifyVariantId: result.shopifyVariantId,
          price: product.targetPrice!, // non-null: assertPublishReady gate ensures this
        },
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
    const errorMessage = formatShopifyError(e);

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

// ── Resync service ────────────────────────────────────────────────────────────

export interface ResyncProductResult {
  product: Product;
  shopifyProductId: string;
  shopifyVariantId: string | null;
}

/**
 * Resync an already-published product to Shopify using current local data.
 *
 * Distinct from publishProduct:
 *   - Requires shopifyProductId to already be set (explicit gate).
 *   - Always calls updateShopifyProduct — never create.
 *   - Does NOT modify product.shopifyProductId (it cannot change).
 *   - WorkflowRun name is "product-resync" for clear history separation.
 *   - completedAt (set after Shopify success) is later than product.updatedAt,
 *     so shopifyDrifted clears naturally on the next products fetch.
 *
 * Safety: product record is NOT modified on any failure path.
 */
export async function resyncProduct(
  db: PrismaClient,
  productId: string,
  shopifyConfig: ShopifyClientConfig
): Promise<ResyncProductResult> {
  // ── 1. Load product ────────────────────────────────────────────────────────
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) return Promise.reject(Object.assign(new Error("Product not found"), { notFound: true }));

  // ── 2. Resync gate ─────────────────────────────────────────────────────────
  assertResyncReady(product);

  // ── 3. WorkflowRun ─────────────────────────────────────────────────────────
  const run = await createRun(db, "product-resync", "manual", productId);

  // ── 4. Audit: attempt ─────────────────────────────────────────────────────
  await writeAudit({
    db,
    entityType: "product",
    entityId: product.id,
    action: "update",
    actorType: "system",
    actorRef: "shopify-resync",
    before: { shopifyProductId: product.shopifyProductId },
    after: { resyncAttempt: true },
  });

  // Look up the persisted Shopify variant ID so the update targets the exact
  // variant rather than relying on Shopify's positional single-variant matching.
  // If null (no ProductVariant row yet), updateShopifyProduct falls back to
  // positional matching. The upsert on success creates the row so all future
  // resyncs use explicit targeting instead.
  const variantRow = await db.productVariant.findFirst({
    where: { productId: product.id, sku: product.sku },
    select: { shopifyVariantId: true },
  });

  const payload = {
    title: product.title,
    sku: product.sku,
    price: String(product.targetPrice),
    body_html: null,
    vendor: null,
    product_type: product.category ?? null,
  };

  try {
    // ── 5. Shopify update ─────────────────────────────────────────────────────
    const result = await updateShopifyProduct(
      shopifyConfig,
      product.shopifyProductId!,
      payload,
      variantRow?.shopifyVariantId ?? null
    );

    // Persist shopifyVariantId via upsert — same contract as publishProduct.
    // Ensures variant row is created if missing so future resyncs can use
    // explicit variant targeting rather than the positional fallback.
    if (result.shopifyVariantId) {
      await db.productVariant.upsert({
        where: { sku: product.sku },
        update: { shopifyVariantId: result.shopifyVariantId },
        create: {
          productId: product.id,
          sku: product.sku,
          shopifyVariantId: result.shopifyVariantId,
          price: product.targetPrice!, // non-null: assertResyncReady gate ensures this
        },
      });
    }

    // ── 6a. Success ───────────────────────────────────────────────────────────
    await writeAudit({
      db,
      entityType: "product",
      entityId: product.id,
      action: "update",
      actorType: "system",
      actorRef: "shopify-resync",
      before: { shopifyProductId: product.shopifyProductId },
      after: {
        shopifyProductId: result.shopifyProductId,
        shopifyVariantId: result.shopifyVariantId,
        resyncSuccess: true,
      },
    });

    // completeRun sets completedAt *after* product.updatedAt, so shopifyDrifted
    // clears on the next products fetch without needing a product record touch.
    await completeRun(db, run.id);

    return {
      product,
      shopifyProductId: result.shopifyProductId,
      shopifyVariantId: result.shopifyVariantId,
    };
  } catch (e) {
    // ── 6b. Failure: product unchanged, log, rethrow ──────────────────────────
    const errorMessage = formatShopifyError(e);

    await writeAudit({
      db,
      entityType: "product",
      entityId: product.id,
      action: "update",
      actorType: "system",
      actorRef: "shopify-resync",
      before: { shopifyProductId: product.shopifyProductId },
      after: { resyncFailure: true, error: errorMessage },
    });

    await failRun(db, run.id, errorMessage);
    throw e;
  }
}
