/**
 * Contract tests: product-service gross-margin recomputation dispatch — Phase 67.
 *
 * Locks the exact dispatch behavior of resolveCreateGrossMarginTarget and
 * resolveUpdateGrossMarginTarget so the write-path branch semantics cannot
 * drift silently after the economics math itself is already frozen.
 *
 * Covers:
 *   A. resolveCreateGrossMarginTarget — explicit override, null fall-through,
 *      auto-compute path, missing-input null result
 *   B. resolveUpdateGrossMarginTarget — explicit override (including null),
 *      recompute-on-change (new value / existing Decimal / both), omit-from-update,
 *      Prisma.Decimal → Number() conversion, null existing inputs
 *
 * Pure function tests — zero DB, zero network, zero HTTP required.
 */
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  resolveCreateGrossMarginTarget,
  resolveUpdateGrossMarginTarget,
} from "../services/product-service.js";

// ── Fixtures ───────────────────────────────────────────────────────────────────

const EXISTING_WITH_COSTS = {
  landedCost: new Prisma.Decimal("12.50"),
  targetPrice: new Prisma.Decimal("80.00"),
};

const EXISTING_NO_COSTS = {
  landedCost: null,
  targetPrice: null,
};

// ── A: resolveCreateGrossMarginTarget ─────────────────────────────────────────

// A1. Explicit positive value wins — no auto-compute
assert.equal(
  resolveCreateGrossMarginTarget({ grossMarginTarget: 0.45, landedCost: 10, targetPrice: 100 }),
  0.45,
  "A1: explicit grossMarginTarget wins over auto-compute"
);

// A2. Explicit zero is a valid override (zero ≠ falsy in the guard condition)
assert.equal(
  resolveCreateGrossMarginTarget({ grossMarginTarget: 0, landedCost: 10, targetPrice: 100 }),
  0,
  "A2: explicit grossMarginTarget = 0 is not treated as absent — override wins"
);

// A3. Explicit null falls through to auto-compute — null is NOT stored as-is on create
assert.equal(
  resolveCreateGrossMarginTarget({ grossMarginTarget: null, landedCost: 10, targetPrice: 100 }),
  0.9,
  "A3: explicit null falls through to auto-compute — null does not short-circuit create path"
);

// A4. Undefined grossMarginTarget triggers auto-compute when economics inputs are present
assert.equal(
  resolveCreateGrossMarginTarget({ landedCost: 40, targetPrice: 100 }),
  0.6,
  "A4: undefined grossMarginTarget → auto-compute: (100 - 40) / 100 = 0.6"
);

// A5. No economics inputs → compute returns null (guard conditions not met)
assert.equal(
  resolveCreateGrossMarginTarget({}),
  null,
  "A5: missing landedCost and targetPrice → computeGrossMarginTarget returns null"
);

// A6. Explicit null with missing economics inputs → null from compute (not stored null)
assert.equal(
  resolveCreateGrossMarginTarget({ grossMarginTarget: null }),
  null,
  "A6: explicit null + no inputs → falls to compute → null (both inputs missing)"
);

// ── B: resolveUpdateGrossMarginTarget ─────────────────────────────────────────

// B1. Explicit number override wins — existing values and economics change irrelevant
assert.equal(
  resolveUpdateGrossMarginTarget(
    { grossMarginTarget: 0.45, landedCost: 20 },
    EXISTING_WITH_COSTS
  ),
  0.45,
  "B1: explicit grossMarginTarget override wins even when economics field also changes"
);

// B2. Explicit null override stores null — unlike create, update stores null directly
assert.equal(
  resolveUpdateGrossMarginTarget(
    { grossMarginTarget: null },
    EXISTING_WITH_COSTS
  ),
  null,
  "B2: explicit null in update stores null — asymmetric from create behavior"
);

// B3. landedCost patched → recompute using new landedCost + existing Decimal targetPrice
//     Verifies Prisma.Decimal → Number() conversion: Number(Decimal("80.00")) = 80
assert.equal(
  resolveUpdateGrossMarginTarget(
    { landedCost: 20 },
    EXISTING_WITH_COSTS
  ),
  (80 - 20) / 80,
  "B3: new landedCost + existing Decimal targetPrice via Number() → recomputed ratio"
);

// B4. targetPrice patched → recompute using existing Decimal landedCost + new targetPrice
//     Verifies Prisma.Decimal → Number() conversion: Number(Decimal("12.50")) = 12.5
assert.equal(
  resolveUpdateGrossMarginTarget(
    { targetPrice: 60 },
    EXISTING_WITH_COSTS
  ),
  (60 - 12.5) / 60,
  "B4: existing Decimal landedCost via Number() + new targetPrice → recomputed ratio"
);

// B5. Both economics fields patched → recompute from both new values (existing ignored)
assert.equal(
  resolveUpdateGrossMarginTarget(
    { landedCost: 20, targetPrice: 60 },
    EXISTING_WITH_COSTS
  ),
  (60 - 20) / 60,
  "B5: both landedCost and targetPrice patched → recompute from new values only"
);

// B6. No economics fields and no override → undefined (omit grossMarginTarget from patch)
assert.equal(
  resolveUpdateGrossMarginTarget(
    { title: "New Title" } as {},
    EXISTING_WITH_COSTS
  ),
  undefined,
  "B6: no economics fields and no override → undefined preserves existing DB value"
);

// B7. Economics touched but existing Decimal values are null → compute receives null inputs → null
assert.equal(
  resolveUpdateGrossMarginTarget(
    { landedCost: 20 },
    EXISTING_NO_COSTS
  ),
  null,
  "B7: landedCost patched but existing targetPrice is null → compute receives null → null"
);

// B8. Both existing values null, no data economics → undefined (omit-from-update path)
assert.equal(
  resolveUpdateGrossMarginTarget({}, EXISTING_NO_COSTS),
  undefined,
  "B8: no patch fields on a product with null costs → undefined — do not write null"
);

console.log("✓ product-service-margin-dispatch: 14/14 assertions passed");
