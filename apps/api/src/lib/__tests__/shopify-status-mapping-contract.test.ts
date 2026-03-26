/**
 * Contract tests: Shopify status mapping pure functions — Phase 66.
 *
 * Locks the exact behavior of mapFinancialStatus and mapFulfillmentStatus so
 * that persisted order state cannot drift silently if mappings are changed.
 *
 * These functions translate inbound Shopify webhook status strings to internal
 * FinancialStatus / FulfillmentStatus enum values before every DB write. A
 * silent regression here corrupts order records with no visible error.
 *
 * Covers:
 *   A. mapFinancialStatus — all seven explicit map entries
 *   B. mapFinancialStatus — lossy mapping and fallback behavior
 *   C. mapFulfillmentStatus — all three explicit map entries
 *   D. mapFulfillmentStatus — falsy inputs and unknown-string fallback
 *
 * Pure function tests — zero DB, zero network, zero HTTP required.
 */
import assert from "node:assert/strict";
import {
  mapFinancialStatus,
  mapFulfillmentStatus,
} from "../services/shopify-ingestion.js";

// ── A: mapFinancialStatus — known direct mappings ─────────────────────────────

// A1. "pending" maps to "pending"
assert.equal(
  mapFinancialStatus("pending"),
  "pending",
  "A1: pending → pending"
);

// A2. "authorized" maps to "authorized"
assert.equal(
  mapFinancialStatus("authorized"),
  "authorized",
  "A2: authorized → authorized"
);

// A3. "partially_paid" maps to "partially_paid"
assert.equal(
  mapFinancialStatus("partially_paid"),
  "partially_paid",
  "A3: partially_paid → partially_paid"
);

// A4. "paid" maps to "paid"
assert.equal(
  mapFinancialStatus("paid"),
  "paid",
  "A4: paid → paid"
);

// A5. "refunded" maps to "refunded"
assert.equal(
  mapFinancialStatus("refunded"),
  "refunded",
  "A5: refunded → refunded"
);

// A6. "voided" maps to "voided"
assert.equal(
  mapFinancialStatus("voided"),
  "voided",
  "A6: voided → voided"
);

// ── B: mapFinancialStatus — lossy mapping and fallback behavior ───────────────

// B1. "partially_refunded" collapses to "partially_paid" — refund state is lost.
//     This is an intentional lossy mapping; do not change without an explicit
//     semantics phase and contract-test update.
assert.equal(
  mapFinancialStatus("partially_refunded"),
  "partially_paid",
  "B1: partially_refunded → partially_paid (intentional lossy mapping — refund state collapsed)"
);

// B2. null input falls back to "pending"
assert.equal(
  mapFinancialStatus(null),
  "pending",
  "B2: null → pending (silent default)"
);

// B3. undefined input falls back to "pending"
assert.equal(
  mapFinancialStatus(undefined),
  "pending",
  "B3: undefined → pending (silent default)"
);

// B4. Unknown Shopify status string falls back to "pending"
assert.equal(
  mapFinancialStatus("unknown_shopify_status"),
  "pending",
  "B4: unknown string → pending (silent fallback — value is persisted as-is)"
);

// ── C: mapFulfillmentStatus — known direct mappings ──────────────────────────

// C1. "fulfilled" maps to "fulfilled"
assert.equal(
  mapFulfillmentStatus("fulfilled"),
  "fulfilled",
  "C1: fulfilled → fulfilled"
);

// C2. "partial" maps to "partially_fulfilled"
assert.equal(
  mapFulfillmentStatus("partial"),
  "partially_fulfilled",
  "C2: partial → partially_fulfilled"
);

// C3. "restocked" maps to "cancelled" — Shopify restocked items are treated as
//     cancelled orders in the internal domain. Do not change without explicit
//     semantics phase and contract-test update.
assert.equal(
  mapFulfillmentStatus("restocked"),
  "cancelled",
  "C3: restocked → cancelled (intentional non-obvious mapping)"
);

// ── D: mapFulfillmentStatus — falsy inputs and unknown-string fallback ────────

// D1. null input falls back to "unfulfilled" (via !s early return)
assert.equal(
  mapFulfillmentStatus(null),
  "unfulfilled",
  "D1: null → unfulfilled (falsy early return)"
);

// D2. undefined input falls back to "unfulfilled" (via !s early return)
assert.equal(
  mapFulfillmentStatus(undefined),
  "unfulfilled",
  "D2: undefined → unfulfilled (falsy early return)"
);

// D3. Empty string falls back to "unfulfilled" (via !s early return)
assert.equal(
  mapFulfillmentStatus(""),
  "unfulfilled",
  "D3: empty string → unfulfilled (falsy early return)"
);

// D4. Unknown Shopify status string falls back to "unfulfilled"
assert.equal(
  mapFulfillmentStatus("unknown_shopify_status"),
  "unfulfilled",
  "D4: unknown string → unfulfilled (silent fallback)"
);

console.log("✓ shopify-status-mapping-contract: 17/17 assertions passed");
