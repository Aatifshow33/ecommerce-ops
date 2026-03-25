/**
 * Contract tests: lastPublishRun field in GET /api/products list response — Phase 59.
 *
 * Locks the canonical shape of the lastPublishRun sub-object embedded in each
 * product item returned by the GET /api/products list endpoint.
 *
 * The API-side parse gate converts Prisma Date objects to ISO strings before
 * calling LastPublishRunSchema.safeParse().  Tests here prove that:
 *   - valid wire-format shapes (string dates) are accepted
 *   - Date objects are rejected — confirming the conversion is mandatory
 *   - malformed shapes are rejected deterministically
 *   - extra Prisma fields (e.g. triggerRef) are stripped, not rejected
 *
 * Pure schema tests — zero DB, zero network required.
 */
import assert from "node:assert/strict";
import { LastPublishRunSchema } from "@ecommerce-ops/shared";

const VALID_RUN = {
  status: "completed",
  completedAt: "2024-09-01T12:00:00.000Z",
  errorMessage: null,
  createdAt: "2024-09-01T11:59:00.000Z",
};

// ── A: Valid shapes ────────────────────────────────────────────────────────────

// A1. Valid completed run parses successfully
{
  const result = LastPublishRunSchema.safeParse(VALID_RUN);
  assert.equal(result.success, true,
    "A1: valid completed run must parse successfully");
}

// A2. status is preserved after parse
{
  const result = LastPublishRunSchema.safeParse(VALID_RUN);
  assert.ok(
    result.success && result.data.status === "completed",
    "A2: status must be preserved — not silently dropped"
  );
}

// A3. completedAt: null is accepted (run still in-progress or pending)
{
  const result = LastPublishRunSchema.safeParse({ ...VALID_RUN, completedAt: null });
  assert.equal(result.success, true,
    "A3: completedAt: null must be accepted — run may not yet be complete");
}

// A4. errorMessage: null is accepted (no error on successful run)
{
  const result = LastPublishRunSchema.safeParse({ ...VALID_RUN, errorMessage: null });
  assert.equal(result.success, true,
    "A4: errorMessage: null must be accepted");
}

// A5. errorMessage as string is accepted (failed run path)
{
  const result = LastPublishRunSchema.safeParse({
    ...VALID_RUN,
    status: "failed",
    errorMessage: "Shopify API timeout",
  });
  assert.equal(result.success, true,
    "A5: errorMessage as string must be accepted — failed run path");
}

// ── B: Missing required fields → rejected ─────────────────────────────────────

// B1. Missing status → rejected
{
  const result = LastPublishRunSchema.safeParse({
    completedAt: null,
    errorMessage: null,
    createdAt: "2024-09-01T11:59:00.000Z",
  });
  assert.equal(result.success, false,
    "B1: missing status must be rejected");
}

// B2. Missing createdAt → rejected
{
  const result = LastPublishRunSchema.safeParse({
    status: "completed",
    completedAt: null,
    errorMessage: null,
  });
  assert.equal(result.success, false,
    "B2: missing createdAt must be rejected");
}

// ── C: Date objects are rejected — API must convert before validating ──────────

// C1. createdAt as Date object → rejected (confirms API-side ISO conversion is mandatory)
{
  const result = LastPublishRunSchema.safeParse({
    ...VALID_RUN,
    createdAt: new Date("2024-09-01T11:59:00.000Z"),
  });
  assert.equal(result.success, false,
    "C1: createdAt as Date object must be rejected — proves API must call .toISOString() before validating");
}

// C2. completedAt as Date object → rejected
{
  const result = LastPublishRunSchema.safeParse({
    ...VALID_RUN,
    completedAt: new Date("2024-09-01T12:00:00.000Z"),
  });
  assert.equal(result.success, false,
    "C2: completedAt as Date object must be rejected — proves API must call .toISOString() before validating");
}

// ── D: null handled by .nullable() wrapper ────────────────────────────────────

// D1. null → rejected by base schema (caller uses .nullable() for the no-run case)
{
  const result = LastPublishRunSchema.safeParse(null);
  assert.equal(result.success, false,
    "D1: null must be rejected by the base schema — callers use .nullable() for the no-run case");
}

// ── E: Extra fields are stripped ──────────────────────────────────────────────

// E1. triggerRef included by Prisma select but consumed only for lookup — must be stripped
{
  const result = LastPublishRunSchema.safeParse({ ...VALID_RUN, triggerRef: "abc-product-id" });
  assert.equal(result.success, true,
    "E1: extra fields (e.g. triggerRef) must be stripped, not rejected");
  assert.ok(
    result.success && !("triggerRef" in result.data),
    "E1b: triggerRef must not be present in parsed output"
  );
}

console.log("✓ products-last-publish-run-contract: 12/12 assertions passed");
