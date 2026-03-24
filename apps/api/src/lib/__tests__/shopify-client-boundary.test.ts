/**
 * Contract tests: Shopify client boundary classification — Phase 33.
 *
 * Verifies that shopify-client.ts correctly classifies all critical
 * response-shape failures as ShopifyApiError so route handlers can
 * return 502 (not 500) and WorkflowRuns get clear error messages.
 *
 * Uses globalThis.fetch stubbing — no mocking library required.
 * Node 18+ provides Response globally. Stub is always restored in `finally`.
 */
import assert from "node:assert/strict";
import {
  createShopifyProduct,
  getShopifyProduct,
  ShopifyApiError,
} from "../services/shopify-client.js";

const CONFIG = { storeDomain: "test.myshopify.com", accessToken: "test-token" };
const PAYLOAD = { title: "Test Product", sku: "SKU-001", price: "9.99" };

/** Temporarily stub globalThis.fetch for one async call, then restore. */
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

function fakeResponse(body: string, status: number, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

// ── Write path (createShopifyProduct → shopifyFetch) ──────────────────────────

// 1. Non-JSON response on write path → ShopifyApiError mentioning "Non-JSON"
{
  let caught: unknown;
  try {
    await withFetch(
      async () => fakeResponse("<!DOCTYPE html><html><body>Service Unavailable</body></html>", 503, "text/html"),
      () => createShopifyProduct(CONFIG, PAYLOAD)
    );
  } catch (e) { caught = e; }
  assert(caught instanceof ShopifyApiError,
    "write: non-JSON response must throw ShopifyApiError, not SyntaxError");
  assert.strictEqual(
    (caught as ShopifyApiError).shopifyErrors,
    "Non-JSON response from Shopify",
    "write: shopifyErrors must carry the Non-JSON classification for operator visibility"
  );
}

// 2. Non-2xx JSON response on write path → ShopifyApiError with correct HTTP status
{
  let caught: unknown;
  try {
    await withFetch(
      async () => fakeResponse(JSON.stringify({ errors: "Title can't be blank" }), 422),
      () => createShopifyProduct(CONFIG, PAYLOAD)
    );
  } catch (e) { caught = e; }
  assert(caught instanceof ShopifyApiError,
    "write: non-2xx JSON response must throw ShopifyApiError");
  assert.strictEqual((caught as ShopifyApiError).status, 422,
    "write: ShopifyApiError must carry the HTTP status from the response");
}

// 3. 200 JSON with missing product.id on write path → ShopifyApiError (not silent false-success)
{
  let caught: unknown;
  try {
    await withFetch(
      async () => fakeResponse(JSON.stringify({ product: {} }), 200),
      () => createShopifyProduct(CONFIG, PAYLOAD)
    );
  } catch (e) { caught = e; }
  assert(caught instanceof ShopifyApiError,
    "write: 200 response missing product.id must throw ShopifyApiError, not return empty result");
}

// 4. Successful write response → normalized ShopifyPublishResult with string IDs
{
  const result = await withFetch(
    async () => fakeResponse(
      JSON.stringify({ product: { id: 9433863389439, variants: [{ id: 48327438860543 }] } }),
      200
    ),
    () => createShopifyProduct(CONFIG, PAYLOAD)
  );
  assert.strictEqual(result.shopifyProductId, "9433863389439",
    "write: numeric product.id must be string-normalized in result");
  assert.strictEqual(result.shopifyVariantId, "48327438860543",
    "write: numeric variant.id must be string-normalized in result");
}

// ── Read path (getShopifyProduct) ─────────────────────────────────────────────

// 5. Non-JSON response on read path → ShopifyApiError mentioning "Non-JSON"
{
  let caught: unknown;
  try {
    await withFetch(
      async () => fakeResponse("<!DOCTYPE html><html><body>Service Unavailable</body></html>", 503, "text/html"),
      () => getShopifyProduct(CONFIG, "9433863389439")
    );
  } catch (e) { caught = e; }
  assert(caught instanceof ShopifyApiError,
    "read: non-JSON response must throw ShopifyApiError, not SyntaxError");
  assert.strictEqual(
    (caught as ShopifyApiError).shopifyErrors,
    "Non-JSON response from Shopify",
    "read: shopifyErrors must carry the Non-JSON classification for operator visibility"
  );
}

// 6. 200 JSON with missing product.id on read path → ShopifyApiError
{
  let caught: unknown;
  try {
    await withFetch(
      async () => fakeResponse(JSON.stringify({ product: {} }), 200),
      () => getShopifyProduct(CONFIG, "9433863389439")
    );
  } catch (e) { caught = e; }
  assert(caught instanceof ShopifyApiError,
    "read: 200 response missing product.id must throw ShopifyApiError");
}

// 7. Successful GET response → normalized ShopifyRemoteProduct
{
  const remote = await withFetch(
    async () => fakeResponse(
      JSON.stringify({
        product: {
          id: 9433863389439,
          title: "Live Test Product",
          status: "active",
          product_type: "Gadget",
          vendor: "Acme",
          variants: [{ price: "29.99", sku: "SHOPIFY-LIVE-001" }],
        },
      }),
      200
    ),
    () => getShopifyProduct(CONFIG, "9433863389439")
  );
  assert.strictEqual(remote.shopifyProductId, "9433863389439",
    "read: numeric product.id must be string-normalized");
  assert.strictEqual(remote.title, "Live Test Product",
    "read: title must be returned from response");
  assert.strictEqual(remote.shopifyStatus, "active",
    "read: shopifyStatus must be returned from response");
  assert.strictEqual(remote.firstVariantPrice, "29.99",
    "read: firstVariantPrice must be returned from first variant");
  assert.strictEqual(remote.firstVariantSku, "SHOPIFY-LIVE-001",
    "read: firstVariantSku must be returned from first variant");
}

console.log("✓ shopify-client-boundary: 15/15 assertions passed");
