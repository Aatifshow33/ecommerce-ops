/**
 * Contract tests: formatShopifyError operator-facing message formatter — Phase 35.
 *
 * Locks the exact format used for WorkflowRun.errorMessage and audit log entries
 * when a Shopify boundary failure occurs. Pure function — zero DB/network setup.
 */
import assert from "node:assert/strict";
import { formatShopifyError, ShopifyApiError } from "../services/shopify-client.js";

const URL = "https://test.myshopify.com/admin/api/2024-01/products.json";

// ── ShopifyApiError cases ──────────────────────────────────────────────────────

// 1. Object shopifyErrors → message appended with compact JSON
{
  const e = new ShopifyApiError(422, { errors: { title: ["can't be blank"] } }, URL);
  assert.strictEqual(
    formatShopifyError(e),
    `Shopify API error 422 at ${URL} — {"errors":{"title":["can't be blank"]}}`,
    "object shopifyErrors must be JSON-serialized and appended"
  );
}

// 2. String shopifyErrors → raw string appended, no extra JSON quoting
{
  const e = new ShopifyApiError(503, "Non-JSON response from Shopify", URL);
  assert.strictEqual(
    formatShopifyError(e),
    `Shopify API error 503 at ${URL} — Non-JSON response from Shopify`,
    "string shopifyErrors must be appended as-is, not JSON-stringified"
  );
}

// 3. Empty string shopifyErrors → message only, no trailing separator
{
  const e = new ShopifyApiError(500, "", URL);
  assert.strictEqual(
    formatShopifyError(e),
    `Shopify API error 500 at ${URL}`,
    "empty string shopifyErrors must produce message only"
  );
}

// 4. null shopifyErrors → message only
{
  const e = new ShopifyApiError(401, null, URL);
  assert.strictEqual(
    formatShopifyError(e),
    `Shopify API error 401 at ${URL}`,
    "null shopifyErrors must produce message only"
  );
}

// 5. undefined shopifyErrors → message only
{
  const e = new ShopifyApiError(503, undefined, URL);
  assert.strictEqual(
    formatShopifyError(e),
    `Shopify API error 503 at ${URL}`,
    "undefined shopifyErrors must produce message only"
  );
}

// ── Non-ShopifyApiError fallbacks ─────────────────────────────────────────────

// 6. Ordinary Error → e.message
{
  const e = new Error("DB connection refused");
  assert.strictEqual(
    formatShopifyError(e),
    "DB connection refused",
    "ordinary Error must return e.message"
  );
}

// 7. Non-Error thrown value → String(e)
{
  assert.strictEqual(
    formatShopifyError("something went wrong"),
    "something went wrong",
    "string thrown value must return String(e)"
  );
  assert.strictEqual(
    formatShopifyError(42),
    "42",
    "number thrown value must return String(e)"
  );
}

console.log("✓ shopify-error-format: 9/9 assertions passed");
