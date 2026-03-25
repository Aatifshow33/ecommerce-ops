/**
 * Contract tests: reconcile route response shape — Phase 47.
 *
 * Locks the outward HTTP contract of GET /api/products/:id/reconcile.
 * Uses buildApp() + app.inject() with real DB fixtures and stubbed
 * globalThis.fetch so no actual Shopify network calls are made.
 *
 * Scenarios:
 *   A. in_sync + no_variant_row     → status "in_sync",        integrity "no_variant_row",             recommendedAction "resync"
 *   B. in_sync + missing_variant_id → status "in_sync",        integrity "missing_shopify_variant_id",  recommendedAction "resync"
 *   C. remote_changed + debt        → status "remote_changed", integrity "no_variant_row",             recommendedAction "inspect" (not overwritten)
 *   D. in_sync + ok integrity       → status "in_sync",        integrity "ok",                         recommendedAction "none"
 */
import assert from "node:assert/strict";
import { buildApp } from "../../app.js";

// Must be set before buildApp() so envPlugin picks them up
process.env["SHOPIFY_STORE_DOMAIN"] = "test.myshopify.com";
process.env["SHOPIFY_ACCESS_TOKEN"] = "test-token-phase47";

// ── Fetch stub helpers ────────────────────────────────────────────────────────

/** Temporarily replace globalThis.fetch for the duration of fn(), then restore. */
async function withFetch<T>(
  stub: () => Promise<Response>,
  fn: () => Promise<T>
): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = stub as typeof fetch;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

function shopifyProductResponse(
  shopifyProductId: string,
  title: string,
  sku: string,
  price = "10.00"
): Response {
  return new Response(
    JSON.stringify({
      product: {
        id: Number(shopifyProductId),
        title,
        status: "active",
        product_type: "",
        vendor: "",
        variants: [{ price, sku }],
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const app = await buildApp();
  await app.ready();

  const suffix = String(Date.now());
  const SKU_A = `REC47-A-${suffix}`;
  const SKU_B = `REC47-B-${suffix}`;
  const SKU_C = `REC47-C-${suffix}`;
  const SKU_D = `REC47-D-${suffix}`;

  // Stable numeric Shopify IDs that won't collide across test runs
  const SHOPIFY_A = `9447047001`;
  const SHOPIFY_B = `9447047002`;
  const SHOPIFY_C = `9447047003`;
  const SHOPIFY_D = `9447047004`;

  try {
    // ── Create DB fixtures ─────────────────────────────────────────────────────

    // A: linked, no variant row → no_variant_row
    const prodA = await app.db.product.create({
      data: { sku: SKU_A, title: "Phase47 Product A", status: "active", shopifyProductId: SHOPIFY_A, targetPrice: "10.00" },
    });

    // B: linked, variant row with null shopifyVariantId → missing_shopify_variant_id
    const prodB = await app.db.product.create({
      data: {
        sku: SKU_B,
        title: "Phase47 Product B",
        status: "active",
        shopifyProductId: SHOPIFY_B,
        targetPrice: "10.00",
        variants: { create: { sku: SKU_B, price: "10.00", shopifyVariantId: null } },
      },
    });

    // C: linked, no variant row, remote title differs → remote_changed + no_variant_row
    const prodC = await app.db.product.create({
      data: { sku: SKU_C, title: "Phase47 Product C", status: "active", shopifyProductId: SHOPIFY_C, targetPrice: "10.00" },
    });

    // D: linked, variant row with shopifyVariantId set → ok
    const prodD = await app.db.product.create({
      data: {
        sku: SKU_D,
        title: "Phase47 Product D",
        status: "active",
        shopifyProductId: SHOPIFY_D,
        targetPrice: "10.00",
        variants: { create: { sku: SKU_D, price: "10.00", shopifyVariantId: "48000047004" } },
      },
    });

    // ── A: in_sync + no_variant_row → recommendedAction "resync" ──────────────
    {
      const res = await withFetch(
        async () => shopifyProductResponse(SHOPIFY_A, "Phase47 Product A", SKU_A),
        () => app.inject({ method: "GET", url: `/api/products/${prodA.id}/reconcile` })
      );
      assert.equal(res.statusCode, 200, "A: HTTP 200");
      const body = res.json() as { success: boolean; data: Record<string, unknown> };
      assert.equal(body.success, true, "A: body.success must be true");
      assert.equal(body.data["status"], "in_sync", "A: status must be in_sync");
      assert.equal(body.data["shopifyVariantIntegrity"], "no_variant_row", "A: integrity must be no_variant_row");
      assert.equal(body.data["recommendedAction"], "resync", "A: recommendedAction must be resync (integrity debt override)");
    }

    // ── B: in_sync + missing_shopify_variant_id → recommendedAction "resync" ──
    {
      const res = await withFetch(
        async () => shopifyProductResponse(SHOPIFY_B, "Phase47 Product B", SKU_B),
        () => app.inject({ method: "GET", url: `/api/products/${prodB.id}/reconcile` })
      );
      assert.equal(res.statusCode, 200, "B: HTTP 200");
      const body = res.json() as { success: boolean; data: Record<string, unknown> };
      assert.equal(body.data["status"], "in_sync", "B: status must be in_sync");
      assert.equal(body.data["shopifyVariantIntegrity"], "missing_shopify_variant_id", "B: integrity must be missing_shopify_variant_id");
      assert.equal(body.data["recommendedAction"], "resync", "B: recommendedAction must be resync");
    }

    // ── C: remote_changed + debt → recommendedAction "inspect" (not overwritten)
    {
      // Remote title differs → hasDiffs = true; no_variant_row debt present
      const res = await withFetch(
        async () => shopifyProductResponse(SHOPIFY_C, "SHOPIFY TITLE CHANGED", SKU_C),
        () => app.inject({ method: "GET", url: `/api/products/${prodC.id}/reconcile` })
      );
      assert.equal(res.statusCode, 200, "C: HTTP 200");
      const body = res.json() as { success: boolean; data: Record<string, unknown> };
      assert.equal(body.data["status"], "remote_changed", "C: status must be remote_changed");
      assert.equal(body.data["shopifyVariantIntegrity"], "no_variant_row", "C: integrity must be no_variant_row");
      assert.equal(body.data["recommendedAction"], "inspect", "C: recommendedAction must be inspect — debt must not overwrite inspect→resync");
    }

    // ── D: in_sync + ok integrity → recommendedAction "none" ──────────────────
    {
      const res = await withFetch(
        async () => shopifyProductResponse(SHOPIFY_D, "Phase47 Product D", SKU_D),
        () => app.inject({ method: "GET", url: `/api/products/${prodD.id}/reconcile` })
      );
      assert.equal(res.statusCode, 200, "D: HTTP 200");
      const body = res.json() as { success: boolean; data: Record<string, unknown> };
      assert.equal(body.data["status"], "in_sync", "D: status must be in_sync");
      assert.equal(body.data["shopifyVariantIntegrity"], "ok", "D: integrity must be ok");
      assert.equal(body.data["recommendedAction"], "none", "D: recommendedAction must be none — clean integrity must not be promoted");
    }

    console.log("✓ reconcile-route-contract: 17/17 assertions passed");

  } finally {
    await app.db.productVariant.deleteMany({ where: { sku: { in: [SKU_A, SKU_B, SKU_C, SKU_D] } } });
    await app.db.product.deleteMany({ where: { sku: { in: [SKU_A, SKU_B, SKU_C, SKU_D] } } });
    await app.close();
  }
}

void main();
