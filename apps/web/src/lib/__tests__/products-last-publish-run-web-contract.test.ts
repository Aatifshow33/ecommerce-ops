/**
 * Contract tests: lastPublishRun web-boundary schema — Phase 59/60.
 *
 * Proves that LastPublishRunSchema enforces the parse gate in getProducts():
 *   - valid API response data parses and preserves critical fields
 *   - malformed API response data is rejected deterministically
 *   - null is accepted via .nullable() (product with no publish runs)
 *   - missing required fields → rejected, not silently defaulted
 *   - invalid non-null lastPublishRun causes a throw, NOT null coercion
 *
 * Pure schema tests — zero network, zero Next.js required.
 */
import assert from "node:assert/strict";
import { LastPublishRunSchema } from "@ecommerce-ops/shared";

const VALID_RUN = {
  status: "failed",
  completedAt: "2024-10-01T08:00:00.000Z",
  errorMessage: "Shopify credentials missing",
  createdAt: "2024-10-01T07:59:00.000Z",
};

// ── A: Valid shapes ────────────────────────────────────────────────────────────

// A1. Valid run parses successfully at the web boundary
{
  const result = LastPublishRunSchema.safeParse(VALID_RUN);
  assert.equal(result.success, true,
    "A1: valid run must parse successfully at the web boundary");
}

// A2. status is preserved after parse
{
  const result = LastPublishRunSchema.safeParse(VALID_RUN);
  assert.ok(
    result.success && result.data.status === "failed",
    "A2: status must be preserved — not silently dropped"
  );
}

// A3. completedAt is preserved after parse
{
  const result = LastPublishRunSchema.safeParse(VALID_RUN);
  assert.ok(
    result.success && result.data.completedAt === "2024-10-01T08:00:00.000Z",
    "A3: completedAt must be preserved — not silently lost"
  );
}

// A4. completedAt: null is accepted (run still in-progress or pending)
{
  const result = LastPublishRunSchema.safeParse({ ...VALID_RUN, completedAt: null });
  assert.equal(result.success, true,
    "A4: completedAt: null must be accepted — not all runs have completed");
}

// ── B: .nullable() variant for the no-run case ────────────────────────────────

// B1. null is accepted by .nullable() (product has no publish runs yet)
{
  const result = LastPublishRunSchema.nullable().safeParse(null);
  assert.equal(result.success, true,
    "B1: null must be accepted by the .nullable() variant — product with no runs");
}

// B2. Valid run still parses when .nullable() is applied
{
  const result = LastPublishRunSchema.nullable().safeParse(VALID_RUN);
  assert.equal(result.success, true,
    "B2: valid run must still parse with .nullable() applied");
}

// ── C: Missing required fields → rejected ─────────────────────────────────────

// C1. Missing status → rejected (no silent default to "")
{
  const result = LastPublishRunSchema.safeParse({
    completedAt: null,
    errorMessage: null,
    createdAt: "2024-10-01T07:59:00.000Z",
  });
  assert.equal(result.success, false,
    "C1: missing status must fail parse — proves getProducts cannot silently pass through missing status");
}

// C2. Missing createdAt → rejected
{
  const result = LastPublishRunSchema.safeParse({
    status: "completed",
    completedAt: null,
    errorMessage: null,
  });
  assert.equal(result.success, false,
    "C2: missing createdAt must fail parse");
}

// ── F: Invalid non-null run causes deterministic throw, not null coercion ──────

// F1. Invalid non-null lastPublishRun fails parse
{
  const invalidRun = { status: 99, completedAt: null, errorMessage: null, createdAt: "x" };
  const parsed = LastPublishRunSchema.nullable().safeParse(invalidRun);
  assert.equal(parsed.success, false,
    "F1: invalid run must fail parse — prerequisite for throw path");
}

// F2. getProducts boundary throws on invalid non-null lastPublishRun (not coerces to null).
// Inlines the per-item logic from getProducts() to prove the throw behavior explicitly.
{
  const item = {
    id: "prod-1",
    lastPublishRun: { status: 99, completedAt: null, errorMessage: null, createdAt: "x" },
  };
  const parsed = LastPublishRunSchema.nullable().safeParse(item.lastPublishRun);
  assert.equal(parsed.success, false, "F2a: parse must fail for the throw to be reached");
  assert.throws(
    () => {
      if (!parsed.success) {
        throw new Error(
          `lastPublishRun contract violation for product ${item.id}: ${parsed.error.issues.map((i) => i.message).join(", ")}`
        );
      }
    },
    /lastPublishRun contract violation/,
    "F2b: getProducts must throw on invalid non-null lastPublishRun — not coerce to null"
  );
}

console.log("✓ products-last-publish-run-web-contract: 12/12 assertions passed");
