/**
 * Contract tests: single-variant Shopify update contract — Phase 36.
 *
 * Proves that updateShopifyProduct:
 *   - always sends exactly one variant in the PUT body
 *   - includes the variant ID in the body when shopifyVariantId is provided
 *   - omits the variant ID (positional fallback) when shopifyVariantId is absent
 *
 * Uses fetch body capture — zero DB/network setup required.
 */
import assert from "node:assert/strict";
import { updateShopifyProduct } from "../services/shopify-client.js";

const CONFIG = { storeDomain: "test.myshopify.com", accessToken: "test-token" };
const PAYLOAD = { title: "Test Product", sku: "SKU-001", price: "9.99" };
const SHOPIFY_PRODUCT_ID = "9433863389439";
const SHOPIFY_VARIANT_ID = "48327438860543";

type CapturedBody = {
  product?: {
    variants?: Array<{ id?: string; sku?: string; price?: string }>;
  };
};

/** Stub fetch, capture request body, return a valid Shopify success response. */
function captureUpdate(): { getBody: () => CapturedBody; stub: typeof fetch } {
  let captured: CapturedBody = {};
  const stub = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    captured = JSON.parse((init?.body as string) ?? "{}") as CapturedBody;
    return new Response(
      JSON.stringify({ product: { id: Number(SHOPIFY_PRODUCT_ID), variants: [{ id: Number(SHOPIFY_VARIANT_ID) }] } }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  return { getBody: () => captured, stub: stub as typeof fetch };
}

// 1. With shopifyVariantId — variant id must appear in the PUT body
{
  const { getBody, stub } = captureUpdate();
  const original = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    await updateShopifyProduct(CONFIG, SHOPIFY_PRODUCT_ID, PAYLOAD, SHOPIFY_VARIANT_ID);
  } finally {
    globalThis.fetch = original;
  }
  const variants = getBody().product?.variants ?? [];
  assert.strictEqual(variants.length, 1,
    "PUT body must contain exactly one variant (single-variant contract)");
  assert.strictEqual(String(variants[0]?.id), SHOPIFY_VARIANT_ID,
    "variant id must be present in PUT body when shopifyVariantId is provided");
}

// 2. Without shopifyVariantId (undefined) — variant id must be absent from PUT body
{
  const { getBody, stub } = captureUpdate();
  const original = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    await updateShopifyProduct(CONFIG, SHOPIFY_PRODUCT_ID, PAYLOAD);
  } finally {
    globalThis.fetch = original;
  }
  const variants = getBody().product?.variants ?? [];
  assert.strictEqual(variants.length, 1,
    "PUT body must contain exactly one variant even without shopifyVariantId");
  assert.strictEqual(variants[0]?.id, undefined,
    "variant id must be absent from PUT body when shopifyVariantId is not provided");
}

// 3. With null shopifyVariantId — variant id must be absent from PUT body
{
  const { getBody, stub } = captureUpdate();
  const original = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    await updateShopifyProduct(CONFIG, SHOPIFY_PRODUCT_ID, PAYLOAD, null);
  } finally {
    globalThis.fetch = original;
  }
  const variants = getBody().product?.variants ?? [];
  assert.strictEqual(variants.length, 1,
    "PUT body must contain exactly one variant when shopifyVariantId is null");
  assert.strictEqual(variants[0]?.id, undefined,
    "variant id must be absent from PUT body when shopifyVariantId is null");
}

// 4. SKU and price are always present in the variant — regardless of ID
{
  const { getBody, stub } = captureUpdate();
  const original = globalThis.fetch;
  globalThis.fetch = stub;
  try {
    await updateShopifyProduct(CONFIG, SHOPIFY_PRODUCT_ID, PAYLOAD, SHOPIFY_VARIANT_ID);
  } finally {
    globalThis.fetch = original;
  }
  const variant = getBody().product?.variants?.[0];
  assert.strictEqual(variant?.sku, PAYLOAD.sku,
    "variant sku must always be present in PUT body");
  assert.strictEqual(variant?.price, PAYLOAD.price,
    "variant price must always be present in PUT body");
}

console.log("✓ shopify-single-variant-contract: 8/8 assertions passed");
