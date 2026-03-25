/**
 * Contract tests: publish and resync web boundary schemas — Phase 58.
 *
 * Proves that PublishResponseDataSchema and ResyncResponseDataSchema
 * enforce the parse gate in publishProductAction / resyncProductAction:
 *   - valid API response data parses and preserves critical fields
 *   - malformed API response data is rejected deterministically
 *     (no silent defaulting to "" or false)
 *
 * Pure schema tests — zero network, zero Next.js required.
 */
import assert from "node:assert/strict";
import {
  PublishResponseDataSchema,
  ResyncResponseDataSchema,
} from "@ecommerce-ops/shared";

// ── A: PublishResponseDataSchema at web boundary ──────────────────────────────

// A1. Valid publish data parses and preserves shopifyProductId
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyProductId: "9433863389439",
    shopifyVariantId: "48327438860543",
    created: true,
  });
  assert.equal(result.success, true,
    "A1: valid publish data must parse successfully at the web boundary");
  assert.ok(
    result.success && result.data.shopifyProductId === "9433863389439",
    "A1b: shopifyProductId must not be silently lost"
  );
}

// A2. created: false parses correctly (update path must not be confused with missing field)
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyProductId: "9433863389441",
    shopifyVariantId: null,
    created: false,
  });
  assert.ok(
    result.success && result.data.created === false,
    "A2: created: false must parse correctly — not the same as missing"
  );
}

// A3. Missing shopifyProductId → safeParse fails → action returns error, not ""
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyVariantId: "123",
    created: true,
  });
  assert.equal(result.success, false,
    "A3: missing shopifyProductId must fail parse — proves action cannot silently default to \"\"");
}

// A4. Missing created → safeParse fails → action returns error, not false
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyProductId: "9433863389439",
    shopifyVariantId: null,
  });
  assert.equal(result.success, false,
    "A4: missing created must fail parse — proves action cannot silently default to false");
}

// A5. null data (API returned data: null) → safeParse fails
{
  const result = PublishResponseDataSchema.safeParse(null);
  assert.equal(result.success, false,
    "A5: null data must fail parse — not a valid publish response");
}

// ── B: ResyncResponseDataSchema at web boundary ───────────────────────────────

// B1. Valid resync data parses and preserves shopifyProductId
{
  const result = ResyncResponseDataSchema.safeParse({
    shopifyProductId: "9433863389439",
    shopifyVariantId: "48327438860543",
  });
  assert.equal(result.success, true,
    "B1: valid resync data must parse successfully at the web boundary");
  assert.ok(
    result.success && result.data.shopifyProductId === "9433863389439",
    "B1b: shopifyProductId must not be silently lost"
  );
}

// B2. Missing shopifyProductId → safeParse fails → action returns error, not ""
{
  const result = ResyncResponseDataSchema.safeParse({ shopifyVariantId: null });
  assert.equal(result.success, false,
    "B2: missing shopifyProductId must fail parse — proves action cannot silently default to \"\"");
}

// B3. null data → safeParse fails
{
  const result = ResyncResponseDataSchema.safeParse(null);
  assert.equal(result.success, false,
    "B3: null data must fail parse — not a valid resync response");
}

// B4. shopifyVariantId: null is valid (not all products have a persisted variant row yet)
{
  const result = ResyncResponseDataSchema.safeParse({
    shopifyProductId: "9433863389439",
    shopifyVariantId: null,
  });
  assert.equal(result.success, true,
    "B4: shopifyVariantId: null must be accepted — not all products have a local variant row");
}

console.log("✓ publish-web-contract: 11/11 assertions passed");
