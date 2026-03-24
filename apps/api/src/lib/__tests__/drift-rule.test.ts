/**
 * Contract tests: centralized Shopify drift rule — Phase 31.
 *
 * Proves isShopifyDrifted() returns the correct boolean for all meaningful
 * cases. This function is the single owner of the drift calculation rule.
 * If any caller tries to inline their own drift logic, these tests become
 * evidence that the canonical behavior already exists and is tested.
 */
import assert from "node:assert/strict";
import { isShopifyDrifted } from "../services/reconcile-service.js";

const SHOPIFY_ID = "9433863389439";
const T_EARLIER = new Date("2024-01-01T10:00:00.000Z");
const T_LATER   = new Date("2024-01-01T11:00:00.000Z"); // T_LATER > T_EARLIER

// 1. True when all conditions met: shopifyProductId set, lastSuccess set, updatedAt after lastSuccess
assert.strictEqual(
  isShopifyDrifted(SHOPIFY_ID, T_LATER, T_EARLIER),
  true,
  "must be true when updatedAt > lastSuccessfulSyncCompletedAt and shopifyProductId is set"
);

// 2. False when shopifyProductId is null — product not yet Shopify-linked
assert.strictEqual(
  isShopifyDrifted(null, T_LATER, T_EARLIER),
  false,
  "must be false when shopifyProductId is null"
);

// 3. False when lastSuccessfulSyncCompletedAt is null — no sync on record
assert.strictEqual(
  isShopifyDrifted(SHOPIFY_ID, T_LATER, null),
  false,
  "must be false when lastSuccessfulSyncCompletedAt is null"
);

// 4. False when lastSuccessfulSyncCompletedAt is undefined — no sync on record
assert.strictEqual(
  isShopifyDrifted(SHOPIFY_ID, T_LATER, undefined),
  false,
  "must be false when lastSuccessfulSyncCompletedAt is undefined"
);

// 5. False when updatedAt equals lastSuccessfulSyncCompletedAt — exact match is not drift
assert.strictEqual(
  isShopifyDrifted(SHOPIFY_ID, T_EARLIER, T_EARLIER),
  false,
  "must be false when updatedAt === lastSuccessfulSyncCompletedAt (boundary — no drift)"
);

// 6. False when updatedAt is before lastSuccessfulSyncCompletedAt — sync is more recent
assert.strictEqual(
  isShopifyDrifted(SHOPIFY_ID, T_EARLIER, T_LATER),
  false,
  "must be false when updatedAt < lastSuccessfulSyncCompletedAt"
);

console.log("✓ drift-rule: 6/6 assertions passed");
