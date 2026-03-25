/**
 * Contract tests: classifyShopifyVariantIntegrity — Phase 44.
 *
 * Pure function — zero DB/network setup required.
 */
import assert from "node:assert/strict";
import { classifyShopifyVariantIntegrity } from "../utils/shopify-variant-integrity.js";

// 1. null shopifyProductId → null (not applicable)
assert.strictEqual(
  classifyShopifyVariantIntegrity(null, [{ sku: "SKU-1", shopifyVariantId: "v1" }], "SKU-1"),
  null,
  "null shopifyProductId → null"
);

// 2. undefined shopifyProductId → null (not applicable)
assert.strictEqual(
  classifyShopifyVariantIntegrity(undefined, [], "SKU-1"),
  null,
  "undefined shopifyProductId → null"
);

// 3. Shopify-linked, no variant rows at all → no_variant_row
assert.strictEqual(
  classifyShopifyVariantIntegrity("9433863389439", [], "SKU-1"),
  "no_variant_row",
  "linked, empty variants → no_variant_row"
);

// 4. Shopify-linked, variants exist but none match the product SKU → no_variant_row
assert.strictEqual(
  classifyShopifyVariantIntegrity("9433863389439", [{ sku: "OTHER", shopifyVariantId: "v1" }], "SKU-1"),
  "no_variant_row",
  "linked, no matching sku → no_variant_row"
);

// 5. Shopify-linked, matching variant row with null shopifyVariantId → missing_shopify_variant_id
assert.strictEqual(
  classifyShopifyVariantIntegrity("9433863389439", [{ sku: "SKU-1", shopifyVariantId: null }], "SKU-1"),
  "missing_shopify_variant_id",
  "linked, variant row with null id → missing_shopify_variant_id"
);

// 6. Shopify-linked, matching variant row with undefined shopifyVariantId → missing_shopify_variant_id
assert.strictEqual(
  classifyShopifyVariantIntegrity("9433863389439", [{ sku: "SKU-1" }], "SKU-1"),
  "missing_shopify_variant_id",
  "linked, variant row with undefined id → missing_shopify_variant_id"
);

// 7. Shopify-linked, matching variant row with valid shopifyVariantId → ok
assert.strictEqual(
  classifyShopifyVariantIntegrity("9433863389439", [{ sku: "SKU-1", shopifyVariantId: "48327438860543" }], "SKU-1"),
  "ok",
  "linked, variant row with valid id → ok"
);

// 8. Multiple variant rows — only the matching SKU determines the result
assert.strictEqual(
  classifyShopifyVariantIntegrity(
    "9433863389439",
    [
      { sku: "OTHER-A", shopifyVariantId: "v1" },
      { sku: "SKU-1", shopifyVariantId: null },
      { sku: "OTHER-B", shopifyVariantId: "v2" },
    ],
    "SKU-1"
  ),
  "missing_shopify_variant_id",
  "only the matching sku row determines the result"
);

console.log("✓ shopify-variant-integrity: 8/8 assertions passed");
