/**
 * Contract tests: economics pure functions — Phase 62.
 *
 * Locks the exact behavior of all economics utility functions so that
 * financially meaningful calculations cannot drift silently.
 *
 * Covers:
 *   A. safeDecimal — scalar parsing and fallback behavior
 *   B. computeGrossMarginTarget — product margin ratio, all guard conditions
 *   C. computeLineMargin — line-item profit, null unitCost fallback
 *   D. sumLandedCosts — order cost aggregation, null/empty handling
 *   E. computeOrderMargin — order-level net margin, default fulfillment cost
 *
 * Pure function tests — zero DB, zero network, zero HTTP required.
 */
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  safeDecimal,
  computeGrossMarginTarget,
  computeLineMargin,
  sumLandedCosts,
  computeOrderMargin,
  DEFAULT_FULFILLMENT_COST,
} from "../services/economics.js";

// ── A: safeDecimal ─────────────────────────────────────────────────────────────

// A1. Valid numeric string parses correctly
assert.equal(
  safeDecimal("29.99").toString(), "29.99",
  "A1: valid numeric string → correct Decimal"
);

// A2. Number input parses correctly
assert.equal(
  safeDecimal(5).toString(), "5",
  "A2: number input → correct Decimal"
);

// A3. null falls back to 0
assert.equal(
  safeDecimal(null).toString(), "0",
  "A3: null → ZERO fallback"
);

// A4. undefined falls back to 0
assert.equal(
  safeDecimal(undefined).toString(), "0",
  "A4: undefined → ZERO fallback"
);

// A5. Unparseable string falls back to 0 (exception caught, returns ZERO)
assert.equal(
  safeDecimal("not-a-number").toString(), "0",
  "A5: unparseable string → ZERO fallback via catch"
);

// ── B: computeGrossMarginTarget ────────────────────────────────────────────────

// B1. Happy-path calculation: (targetPrice − landedCost) / targetPrice
assert.equal(
  computeGrossMarginTarget(40, 100), 0.6,
  "B1: (100 - 40) / 100 = 0.6"
);

// B2. Zero landed cost — full margin
assert.equal(
  computeGrossMarginTarget(0, 100), 1,
  "B2: (100 - 0) / 100 = 1.0"
);

// B3. Breakeven — zero margin
assert.equal(
  computeGrossMarginTarget(100, 100), 0,
  "B3: (100 - 100) / 100 = 0"
);

// B4. Landed cost exceeds price — negative margin is allowed
assert.equal(
  computeGrossMarginTarget(120, 100), -0.2,
  "B4: (100 - 120) / 100 = -0.2 (negative margin permitted)"
);

// B5. null landedCost → null (guard: landedCost == null)
assert.equal(
  computeGrossMarginTarget(null, 100), null,
  "B5: null landedCost → null"
);

// B6. undefined landedCost → null (undefined == null check)
assert.equal(
  computeGrossMarginTarget(undefined, 100), null,
  "B6: undefined landedCost → null"
);

// B7. null targetPrice → null
assert.equal(
  computeGrossMarginTarget(40, null), null,
  "B7: null targetPrice → null"
);

// B8. targetPrice === 0 → null (zero-denominator guard)
assert.equal(
  computeGrossMarginTarget(40, 0), null,
  "B8: targetPrice = 0 → null (zero-denominator guard)"
);

// B9. targetPrice < 0 → null (<= 0 guard)
assert.equal(
  computeGrossMarginTarget(40, -5), null,
  "B9: targetPrice < 0 → null"
);

// ── C: computeLineMargin ───────────────────────────────────────────────────────

// C1. Happy-path: (salePrice − unitCost) × quantity
{
  const result = computeLineMargin({
    salePrice: new Prisma.Decimal("50"),
    unitCost: new Prisma.Decimal("10"),
    quantity: 3,
  });
  assert.ok(
    result.equals(new Prisma.Decimal("120")),
    "C1: (50 - 10) * 3 = 120"
  );
}

// C2. null unitCost → treated as ZERO (conservative: don't inflate margin)
{
  const result = computeLineMargin({
    salePrice: new Prisma.Decimal("50"),
    unitCost: null,
    quantity: 3,
  });
  assert.ok(
    result.equals(new Prisma.Decimal("150")),
    "C2: null unitCost → ZERO fallback → (50 - 0) * 3 = 150"
  );
}

// C3. quantity = 0 → result is 0 regardless of prices
{
  const result = computeLineMargin({
    salePrice: new Prisma.Decimal("50"),
    unitCost: new Prisma.Decimal("10"),
    quantity: 0,
  });
  assert.ok(
    result.equals(new Prisma.Decimal("0")),
    "C3: quantity = 0 → lineMargin = 0"
  );
}

// C4. salePrice below unitCost — negative line margin is allowed
{
  const result = computeLineMargin({
    salePrice: new Prisma.Decimal("0"),
    unitCost: new Prisma.Decimal("10"),
    quantity: 3,
  });
  assert.ok(
    result.equals(new Prisma.Decimal("-30")),
    "C4: (0 - 10) * 3 = -30 (negative line margin permitted)"
  );
}

// ── D: sumLandedCosts ──────────────────────────────────────────────────────────

// D1. Empty array → 0
assert.ok(
  sumLandedCosts([]).equals(new Prisma.Decimal("0")),
  "D1: empty items → 0"
);

// D2. Single item with known cost
assert.ok(
  sumLandedCosts([{ quantity: 2, unitCost: new Prisma.Decimal("5") }]).equals(
    new Prisma.Decimal("10")
  ),
  "D2: quantity=2, unitCost=5 → 10"
);

// D3. null unitCost items contribute 0 (no inflation of landed costs)
assert.ok(
  sumLandedCosts([
    { quantity: 2, unitCost: new Prisma.Decimal("5") },
    { quantity: 1, unitCost: null },
  ]).equals(new Prisma.Decimal("10")),
  "D3: null unitCost item adds 0 → total still 10"
);

// D4. Multiple items with known costs — summed correctly
assert.ok(
  sumLandedCosts([
    { quantity: 2, unitCost: new Prisma.Decimal("5") },
    { quantity: 3, unitCost: new Prisma.Decimal("4") },
  ]).equals(new Prisma.Decimal("22")),
  "D4: (2*5) + (3*4) = 22"
);

// ── E: computeOrderMargin ──────────────────────────────────────────────────────

// E1. Happy path with explicit fulfillmentCostTotal
{
  const r = computeOrderMargin({
    subtotal: new Prisma.Decimal("100"),
    discounts: new Prisma.Decimal("5"),
    landedCostTotal: new Prisma.Decimal("30"),
    fulfillmentCostTotal: new Prisma.Decimal("10"),
  });
  assert.ok(
    r.fulfillmentCostTotal.equals(new Prisma.Decimal("10")),
    "E1: explicit fulfillmentCostTotal passed through unchanged"
  );
  assert.ok(
    r.netMargin.equals(new Prisma.Decimal("55")),
    "E1: 100 - 5 - 30 - 10 = 55"
  );
}

// E2. fulfillmentCostTotal omitted — must fall back to DEFAULT_FULFILLMENT_COST ("3.00")
{
  const r = computeOrderMargin({
    subtotal: new Prisma.Decimal("100"),
    discounts: new Prisma.Decimal("0"),
    landedCostTotal: new Prisma.Decimal("20"),
  });
  assert.ok(
    r.fulfillmentCostTotal.equals(DEFAULT_FULFILLMENT_COST),
    "E2: missing fulfillmentCostTotal → DEFAULT_FULFILLMENT_COST used"
  );
  assert.ok(
    r.netMargin.equals(new Prisma.Decimal("77")),
    "E2: 100 - 0 - 20 - 3.00 = 77"
  );
}

// E3. Costs exceed revenue — negative net margin is allowed
{
  const r = computeOrderMargin({
    subtotal: new Prisma.Decimal("20"),
    discounts: new Prisma.Decimal("0"),
    landedCostTotal: new Prisma.Decimal("25"),
    fulfillmentCostTotal: new Prisma.Decimal("10"),
  });
  assert.ok(
    r.netMargin.equals(new Prisma.Decimal("-15")),
    "E3: 20 - 0 - 25 - 10 = -15 (negative net margin permitted)"
  );
}

console.log("✓ economics-contract: 28/28 assertions passed");
