/**
 * Contract tests: shared filter/query schema coercion behavior — Phase 69.
 *
 * Locks the exact coercion and validation semantics of the shared query/filter
 * schemas so that any change to Zod version, schema definition, or coerce
 * behavior is caught before it silently changes live query results.
 *
 * Critical finding: z.coerce.boolean() uses Boolean() constructor semantics.
 * In JavaScript, Boolean("false") === true because "false" is a non-empty string.
 * This means string "false" (the value HTTP query params carry) coerces to TRUE,
 * not false. This affects any filter that uses z.coerce.boolean(), including
 * TicketFilterSchema.resolvedOnly which is used live in the dashboard.
 *
 * Covers:
 *   A. PaginationQuerySchema — numeric coercion, defaults, boundaries
 *   B. ProductFilterSchema  — boolean coercion, string pass-through
 *   C. OrderFilterSchema    — date coercion, string pass-through
 *   D. TicketFilterSchema   — boolean coercion (live-risk path)
 *
 * Pure function tests — zero DB, zero network, zero HTTP required.
 */
import assert from "node:assert/strict";
import {
  PaginationQuerySchema,
  ProductFilterSchema,
  OrderFilterSchema,
  TicketFilterSchema,
} from "@ecommerce-ops/shared";

// ── A: PaginationQuerySchema ───────────────────────────────────────────────────

// A1. Omitted page and limit fall back to schema defaults
{
  const r = PaginationQuerySchema.safeParse({});
  assert(r.success, "A1: empty input should succeed (defaults apply)");
  assert.equal(r.data.page, 1, "A1: omitted page defaults to 1");
  assert.equal(r.data.limit, 20, "A1: omitted limit defaults to 20");
}

// A2. String "2" coerces to number 2 for page
{
  const r = PaginationQuerySchema.safeParse({ page: "2" });
  assert(r.success, "A2: page=\"2\" should parse successfully");
  assert.equal(r.data.page, 2, "A2: page=\"2\" coerces to number 2");
}

// A3. String "50" coerces to number 50 for limit
{
  const r = PaginationQuerySchema.safeParse({ limit: "50" });
  assert(r.success, "A3: limit=\"50\" should parse successfully");
  assert.equal(r.data.limit, 50, "A3: limit=\"50\" coerces to number 50");
}

// A4. page="0" fails min(1) constraint
{
  const r = PaginationQuerySchema.safeParse({ page: "0" });
  assert(!r.success, "A4: page=\"0\" must fail — below min(1)");
}

// A5. limit="101" fails max(100) constraint
{
  const r = PaginationQuerySchema.safeParse({ limit: "101" });
  assert(!r.success, "A5: limit=\"101\" must fail — above max(100)");
}

// A6. Non-numeric string fails coercion (NaN is rejected)
{
  const r = PaginationQuerySchema.safeParse({ page: "abc" });
  assert(!r.success, "A6: page=\"abc\" must fail — not a valid number");
}

// A7. Float string fails .int() constraint
{
  const r = PaginationQuerySchema.safeParse({ page: "1.5" });
  assert(!r.success, "A7: page=\"1.5\" must fail — not an integer");
}

// ── B: ProductFilterSchema ─────────────────────────────────────────────────────

// B1. lowMarginOnly: "true" → true
{
  const r = ProductFilterSchema.safeParse({ lowMarginOnly: "true" });
  assert(r.success, "B1: lowMarginOnly=\"true\" should parse successfully");
  assert.equal(r.data.lowMarginOnly, true, "B1: lowMarginOnly=\"true\" coerces to true");
}

// B2. lowMarginOnly: "false" → true (documents current z.coerce.boolean() behavior)
// z.coerce.boolean() uses Boolean() constructor: Boolean("false") === true because
// "false" is a non-empty string. Only the empty string "" coerces to false.
// Dashboard page.tsx sends { lowMarginOnly: "true" } only — this path is not
// currently a live issue for products, but the asymmetry must be known.
{
  const r = ProductFilterSchema.safeParse({ lowMarginOnly: "false" });
  assert(r.success, "B2: lowMarginOnly=\"false\" should parse successfully");
  assert.equal(
    r.data.lowMarginOnly,
    true,
    "B2: lowMarginOnly=\"false\" coerces to TRUE (not false) — Boolean(\"false\") === true"
  );
}

// B3. lowMarginOnly: "1" → true
{
  const r = ProductFilterSchema.safeParse({ lowMarginOnly: "1" });
  assert(r.success, "B3: lowMarginOnly=\"1\" should parse successfully");
  assert.equal(r.data.lowMarginOnly, true, "B3: lowMarginOnly=\"1\" coerces to true");
}

// B4. lowMarginOnly: "" → false (empty string is the only falsy non-boolean string)
{
  const r = ProductFilterSchema.safeParse({ lowMarginOnly: "" });
  assert(r.success, "B4: lowMarginOnly=\"\" should parse successfully");
  assert.equal(r.data.lowMarginOnly, false, "B4: lowMarginOnly=\"\" coerces to false — only falsy string");
}

// B5. status: "active" passes through unchanged (no enum validation)
{
  const r = ProductFilterSchema.safeParse({ status: "active" });
  assert(r.success, "B5: status=\"active\" should parse successfully");
  assert.equal(r.data.status, "active", "B5: status=\"active\" passes through as-is");
}

// B6. status: "ACTIVE" passes through unchanged — schema uses z.string(), no enum constraint
// An invalid or wrong-case status value does not produce a 400; it silently returns 0 results.
{
  const r = ProductFilterSchema.safeParse({ status: "ACTIVE" });
  assert(r.success, "B6: status=\"ACTIVE\" passes validation — z.string() has no enum constraint");
  assert.equal(r.data.status, "ACTIVE", "B6: status=\"ACTIVE\" passes through as-is (wrong-case silently returns 0 results)");
}

// ── C: OrderFilterSchema ───────────────────────────────────────────────────────

// C1. from: valid ISO datetime string → Date instance
{
  const r = OrderFilterSchema.safeParse({ from: "2024-01-15T00:00:00.000Z" });
  assert(r.success, "C1: from with valid ISO datetime should parse successfully");
  assert(r.data.from instanceof Date, "C1: from parses to a Date instance");
  assert(!isNaN(r.data.from.getTime()), "C1: from Date is valid (not NaN)");
  assert.equal(
    r.data.from.toISOString(),
    "2024-01-15T00:00:00.000Z",
    "C1: from ISO datetime round-trips exactly"
  );
}

// C2. to: valid ISO datetime string → Date instance
{
  const r = OrderFilterSchema.safeParse({ to: "2024-06-30T23:59:59.000Z" });
  assert(r.success, "C2: to with valid ISO datetime should parse successfully");
  assert(r.data.to instanceof Date, "C2: to parses to a Date instance");
  assert(!isNaN(r.data.to.getTime()), "C2: to Date is valid (not NaN)");
}

// C3. from: "not-a-date" → fails (z.coerce.date() rejects Invalid Date)
{
  const r = OrderFilterSchema.safeParse({ from: "not-a-date" });
  assert(!r.success, "C3: from=\"not-a-date\" must fail — Invalid Date is rejected");
}

// C4. from: "" → fails (empty string produces Invalid Date)
{
  const r = OrderFilterSchema.safeParse({ from: "" });
  assert(!r.success, "C4: from=\"\" must fail — empty string produces Invalid Date");
}

// C5. fulfillmentStatus: "fulfilled" passes through unchanged (no enum validation)
{
  const r = OrderFilterSchema.safeParse({ fulfillmentStatus: "fulfilled" });
  assert(r.success, "C5: fulfillmentStatus=\"fulfilled\" should parse successfully");
  assert.equal(r.data.fulfillmentStatus, "fulfilled", "C5: fulfillmentStatus passes through as-is");
}

// C6. riskStatus: arbitrary string passes through — schema uses z.string(), no enum constraint
// An invalid riskStatus value does not produce a 400; it silently returns 0 results.
{
  const r = OrderFilterSchema.safeParse({ riskStatus: "bogus-value" });
  assert(r.success, "C6: riskStatus=\"bogus-value\" passes validation — z.string() has no enum constraint");
  assert.equal(r.data.riskStatus, "bogus-value", "C6: riskStatus passes through as-is (invalid values silently return 0 results)");
}

// ── D: TicketFilterSchema ──────────────────────────────────────────────────────
//
// LIVE BUG: apps/web/src/app/page.tsx fetches the "Open Tickets" dashboard count with:
//   fetchCount("/api/tickets", { resolvedOnly: "false" })
//
// The tickets route uses strict equality:
//   ...(resolvedOnly === true  && { resolvedAt: { not: null } })  // resolved tickets only
//   ...(resolvedOnly === false && { resolvedAt: null })           // open tickets only
//
// Because z.coerce.boolean("false") → true (not false), the route applies the
// resolved-only filter instead of the open-only filter. The "Open Tickets" stat
// card on the dashboard currently displays the count of RESOLVED tickets.

// D1. resolvedOnly: "true" → true
{
  const r = TicketFilterSchema.safeParse({ resolvedOnly: "true" });
  assert(r.success, "D1: resolvedOnly=\"true\" should parse successfully");
  assert.equal(r.data.resolvedOnly, true, "D1: resolvedOnly=\"true\" coerces to true");
}

// D2. resolvedOnly: "false" → true  ← LIVE BUG
// The dashboard sends resolvedOnly="false" to count open (unresolved) tickets.
// z.coerce.boolean() uses Boolean("false") which is true (non-empty string).
// The route then applies resolvedOnly === true → { resolvedAt: { not: null } }
// and silently counts RESOLVED tickets instead of open tickets.
{
  const r = TicketFilterSchema.safeParse({ resolvedOnly: "false" });
  assert(r.success, "D2: resolvedOnly=\"false\" should parse successfully");
  assert.equal(
    r.data.resolvedOnly,
    true,
    "D2 LIVE BUG: resolvedOnly=\"false\" coerces to TRUE — Boolean(\"false\") === true; " +
      "dashboard Open Tickets count shows resolved tickets, not open tickets"
  );
}

// D3. resolvedOnly: "1" → true
{
  const r = TicketFilterSchema.safeParse({ resolvedOnly: "1" });
  assert(r.success, "D3: resolvedOnly=\"1\" should parse successfully");
  assert.equal(r.data.resolvedOnly, true, "D3: resolvedOnly=\"1\" coerces to true");
}

// D4. resolvedOnly: "" → false (only the empty string coerces to false)
{
  const r = TicketFilterSchema.safeParse({ resolvedOnly: "" });
  assert(r.success, "D4: resolvedOnly=\"\" should parse successfully");
  assert.equal(r.data.resolvedOnly, false, "D4: resolvedOnly=\"\" coerces to false — empty string is the only falsy string value");
}

console.log("✓ filter-query-schema-contract: 23/23 assertions passed");
