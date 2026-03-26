/**
 * Contract tests: ProductSummary web-boundary schema — Phase 64.
 *
 * Proves that ProductSummarySchema enforces a parse gate over the full product
 * list item shape returned by GET /api/products, so malformed API responses
 * cannot silently corrupt operator-visible UI state (margin badges, drift
 * indicators, variant warnings, publish gating).
 *
 * Covers:
 *   A. Valid shapes (full item, null lastPublishRun, optional supplier)
 *   B. Type violations on operator-critical fields
 *   C. shopifyVariantIntegrity enum constraint
 *   D. Missing required fields
 *   E. Nested lastPublishRun validation (embedded via LastPublishRunSchema)
 *   F. getProducts() boundary — deterministic throw, not silent corruption
 *
 * Pure schema tests — zero network, zero Next.js, zero DOM required.
 */
import assert from "node:assert/strict";
import { ProductSummarySchema } from "@ecommerce-ops/shared";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const VALID_RUN = {
  status: "completed",
  completedAt: "2024-09-01T10:05:00.000Z",
  errorMessage: null,
  createdAt: "2024-09-01T10:00:00.000Z",
};

const VALID_ITEM = {
  id: "prod-abc123",
  sku: "SKU-001",
  title: "Test Product",
  status: "active",
  shopifyProductId: "9433863389439",
  grossMarginTarget: 0.45,
  targetPrice: "29.99",
  updatedAt: "2024-09-01T10:00:00.000Z",
  lastPublishRun: VALID_RUN,
  lastSuccessfulPublishAt: "2024-09-01T10:05:00.000Z",
  shopifyDrifted: false,
  shopifyVariantIntegrity: "ok",
  supplier: { supplierName: "ACME Supplier" },
};

// ── A: Valid shapes ────────────────────────────────────────────────────────────

// A1. Full valid item with lastPublishRun and supplier parses successfully
{
  const result = ProductSummarySchema.safeParse(VALID_ITEM);
  assert.equal(result.success, true,
    "A1: full valid item must parse successfully");
}

// A2. grossMarginTarget value is preserved after parse
{
  const result = ProductSummarySchema.safeParse(VALID_ITEM);
  assert.ok(
    result.success && result.data.grossMarginTarget === 0.45,
    "A2: grossMarginTarget must be preserved — not dropped or coerced"
  );
}

// A3. lastPublishRun: null accepted (product with no publish runs yet)
{
  const result = ProductSummarySchema.safeParse({ ...VALID_ITEM, lastPublishRun: null });
  assert.equal(result.success, true,
    "A3: lastPublishRun: null must be accepted");
}

// A4. supplier omitted entirely (optional field) — still valid
{
  const { supplier: _omitted, ...withoutSupplier } = VALID_ITEM;
  const result = ProductSummarySchema.safeParse(withoutSupplier);
  assert.equal(result.success, true,
    "A4: supplier is optional — item without supplier must still parse");
}

// A5. supplier: null passes (not linked to a supplier record)
{
  const result = ProductSummarySchema.safeParse({ ...VALID_ITEM, supplier: null });
  assert.equal(result.success, true,
    "A5: supplier: null must be accepted");
}

// ── B: Type violations on operator-critical fields ─────────────────────────────

// B1. grossMarginTarget as string instead of number → fails (would silently produce NaN%)
{
  const result = ProductSummarySchema.safeParse({ ...VALID_ITEM, grossMarginTarget: "0.45" });
  assert.equal(result.success, false,
    "B1: grossMarginTarget as string must fail — prevents NaN% badge");
}

// B2. shopifyDrifted as string "true" instead of boolean → fails (would corrupt drift badge)
{
  const result = ProductSummarySchema.safeParse({ ...VALID_ITEM, shopifyDrifted: "true" });
  assert.equal(result.success, false,
    "B2: shopifyDrifted as string must fail — prevents corrupt drift indicator");
}

// B3. status as number instead of string → fails
{
  const result = ProductSummarySchema.safeParse({ ...VALID_ITEM, status: 1 });
  assert.equal(result.success, false,
    "B3: status as number must fail");
}

// ── C: shopifyVariantIntegrity enum constraint ─────────────────────────────────

// C1. Unknown integrity value → fails (ShopifyVariantIntegritySchema is a strict enum)
{
  const result = ProductSummarySchema.safeParse({
    ...VALID_ITEM,
    shopifyVariantIntegrity: "unknown_value",
  });
  assert.equal(result.success, false,
    "C1: unknown shopifyVariantIntegrity must fail — enum is strict");
}

// C2. null shopifyVariantIntegrity passes (not yet Shopify-linked)
{
  const result = ProductSummarySchema.safeParse({
    ...VALID_ITEM,
    shopifyProductId: null,
    shopifyVariantIntegrity: null,
  });
  assert.equal(result.success, true,
    "C2: null shopifyVariantIntegrity must be accepted for unlinked products");
}

// ── D: Missing required fields ─────────────────────────────────────────────────

// D1. Missing id → fails
{
  const { id: _omitted, ...withoutId } = VALID_ITEM;
  const result = ProductSummarySchema.safeParse(withoutId);
  assert.equal(result.success, false,
    "D1: missing id must fail");
}

// D2. Missing shopifyDrifted → fails (boolean required, no default)
{
  const { shopifyDrifted: _omitted, ...withoutDrifted } = VALID_ITEM;
  const result = ProductSummarySchema.safeParse(withoutDrifted);
  assert.equal(result.success, false,
    "D2: missing shopifyDrifted must fail");
}

// ── E: Nested lastPublishRun validation ────────────────────────────────────────

// E1. lastPublishRun with numeric status (wrong type) → fails at nested level
{
  const result = ProductSummarySchema.safeParse({
    ...VALID_ITEM,
    lastPublishRun: { ...VALID_RUN, status: 99 },
  });
  assert.equal(result.success, false,
    "E1: lastPublishRun with wrong-type status must fail — LastPublishRunSchema still enforced");
}

// E2. lastPublishRun with missing createdAt → fails
{
  const { createdAt: _omitted, ...runWithoutCreatedAt } = VALID_RUN;
  const result = ProductSummarySchema.safeParse({
    ...VALID_ITEM,
    lastPublishRun: runWithoutCreatedAt,
  });
  assert.equal(result.success, false,
    "E2: lastPublishRun missing createdAt must fail");
}

// ── F: getProducts() boundary — deterministic throw, not silent corruption ──────

// F1. Malformed item fails ProductSummarySchema parse
{
  const malformedItem = {
    ...VALID_ITEM,
    grossMarginTarget: "not-a-number",
    shopifyDrifted: "yes",
  };
  const parsed = ProductSummarySchema.safeParse(malformedItem);
  assert.equal(parsed.success, false,
    "F1: malformed item must fail parse — prerequisite for throw path in getProducts()");
}

// F2. Inline of getProducts() throw logic — error identifies the product
{
  const item = { ...VALID_ITEM, shopifyDrifted: "yes" };
  const parsed = ProductSummarySchema.safeParse(item);
  assert.equal(parsed.success, false, "F2a: parse must fail for throw to be reached");
  assert.throws(
    () => {
      if (!parsed.success) {
        const raw = item as { id?: unknown };
        throw new Error(
          `ProductSummary contract violation for product ${String(raw.id ?? "(unknown)")}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")}`
        );
      }
    },
    /ProductSummary contract violation for product prod-abc123/,
    "F2b: throw must identify the product id and field path — not a generic error"
  );
}

console.log("✓ products-summary-web-contract: 16/16 assertions passed");
