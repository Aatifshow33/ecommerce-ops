/**
 * Contract tests: publish and resync response schemas — Phase 58.
 *
 * Locks the canonical shape of the data returned by:
 *   POST /api/products/:id/publish  → PublishResponseDataSchema
 *   POST /api/products/:id/resync   → ResyncResponseDataSchema
 *
 * These schemas are the runtime gates inserted at the API boundary.
 * Tests here prove the constraints are live and the correct shape is
 * accepted while malformed payloads are rejected deterministically.
 *
 * Pure schema tests — zero DB, zero network required.
 */
import assert from "node:assert/strict";
import {
  PublishResponseDataSchema,
  ResyncResponseDataSchema,
} from "@ecommerce-ops/shared";

const VALID_PUBLISH = {
  shopifyProductId: "9433863389439",
  shopifyVariantId: "48327438860543",
  created: true,
};

const VALID_RESYNC = {
  shopifyProductId: "9433863389439",
  shopifyVariantId: "48327438860543",
};

// ── A: PublishResponseDataSchema ──────────────────────────────────────────────

// A1. Valid publish payload parses successfully
{
  const result = PublishResponseDataSchema.safeParse(VALID_PUBLISH);
  assert.equal(result.success, true,
    "A1: valid publish payload must parse successfully");
}

// A2. shopifyProductId is preserved exactly after parse
{
  const result = PublishResponseDataSchema.safeParse(VALID_PUBLISH);
  assert.ok(
    result.success && result.data.shopifyProductId === "9433863389439",
    "A2: shopifyProductId must be preserved after parse"
  );
}

// A3. shopifyVariantId: null is accepted (first publish may not capture a variant ID)
{
  const result = PublishResponseDataSchema.safeParse({ ...VALID_PUBLISH, shopifyVariantId: null });
  assert.equal(result.success, true,
    "A3: shopifyVariantId: null must be accepted");
}

// A4. created: false is accepted (update path)
{
  const result = PublishResponseDataSchema.safeParse({ ...VALID_PUBLISH, created: false });
  assert.equal(result.success, true,
    "A4: created: false must be accepted (existing product update path)");
}

// A5. Missing shopifyProductId → rejected
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyVariantId: null,
    created: true,
  });
  assert.equal(result.success, false,
    "A5: missing shopifyProductId must be rejected — silent loss would leave product appearing unlinked");
}

// A6. Missing created → rejected
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyProductId: "9433863389439",
    shopifyVariantId: null,
  });
  assert.equal(result.success, false,
    "A6: missing created field must be rejected");
}

// A7. shopifyProductId as number → rejected (Shopify IDs must be string-normalised)
{
  const result = PublishResponseDataSchema.safeParse({
    shopifyProductId: 9433863389439,
    shopifyVariantId: null,
    created: true,
  });
  assert.equal(result.success, false,
    "A7: shopifyProductId as number must be rejected — IDs must be string-normalised");
}

// ── B: ResyncResponseDataSchema ───────────────────────────────────────────────

// B1. Valid resync payload parses successfully
{
  const result = ResyncResponseDataSchema.safeParse(VALID_RESYNC);
  assert.equal(result.success, true,
    "B1: valid resync payload must parse successfully");
}

// B2. shopifyProductId is preserved exactly after parse
{
  const result = ResyncResponseDataSchema.safeParse(VALID_RESYNC);
  assert.ok(
    result.success && result.data.shopifyProductId === "9433863389439",
    "B2: shopifyProductId must be preserved after parse"
  );
}

// B3. shopifyVariantId: null is accepted
{
  const result = ResyncResponseDataSchema.safeParse({ ...VALID_RESYNC, shopifyVariantId: null });
  assert.equal(result.success, true,
    "B3: shopifyVariantId: null must be accepted");
}

// B4. Missing shopifyProductId → rejected
{
  const result = ResyncResponseDataSchema.safeParse({ shopifyVariantId: null });
  assert.equal(result.success, false,
    "B4: missing shopifyProductId must be rejected — silent loss would break Shopify linkage");
}

// B5. shopifyProductId as number → rejected
{
  const result = ResyncResponseDataSchema.safeParse({
    shopifyProductId: 9433863389439,
    shopifyVariantId: null,
  });
  assert.equal(result.success, false,
    "B5: shopifyProductId as number must be rejected");
}

// ── C: Extra fields are handled gracefully ────────────────────────────────────
// The API response includes `product` (full Prisma object) alongside the
// Shopify-ID fields. The schema parse must succeed and strip unknown fields
// rather than failing — this proves the gate works in the real route context.

// C1. Publish schema accepts payload with extra `product` field (strips it)
{
  const result = PublishResponseDataSchema.safeParse({
    ...VALID_PUBLISH,
    product: { id: "abc", sku: "SKU-1", title: "Test Product" },
  });
  assert.equal(result.success, true,
    "C1: publish schema must accept payload that includes a `product` field (strips unknown keys)");
}

// C2. Resync schema accepts payload with extra `product` field (strips it)
{
  const result = ResyncResponseDataSchema.safeParse({
    ...VALID_RESYNC,
    product: { id: "abc", sku: "SKU-1", title: "Test Product" },
  });
  assert.equal(result.success, true,
    "C2: resync schema must accept payload that includes a `product` field (strips unknown keys)");
}

console.log("✓ publish-route-contract: 14/14 assertions passed");
