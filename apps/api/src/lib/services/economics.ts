/**
 * Economics / margin service utilities — Phase 4.
 *
 * Provides provisional line-item and order-level margin calculations.
 * All monetary values use Prisma.Decimal (decimal.js) to preserve precision.
 *
 * These are provisional estimates computed from available landed-cost data.
 * A full economics engine (ad-spend allocation, refund adjustments, etc.) is
 * out of scope until a later phase.
 */

import { Prisma } from "@prisma/client";

// ── Constants ─────────────────────────────────────────────────────────────────

/** Default per-order fulfillment cost (USD) when no actual cost is known. */
export const DEFAULT_FULFILLMENT_COST = new Prisma.Decimal("3.00");

const ZERO = new Prisma.Decimal("0");

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Parse any scalar to a Prisma.Decimal.
 * Returns 0.00 on null / undefined / unparseable input.
 */
export function safeDecimal(
  value: string | number | null | undefined
): Prisma.Decimal {
  try {
    return new Prisma.Decimal(value ?? 0);
  } catch {
    return ZERO;
  }
}

// ── Line-item economics ───────────────────────────────────────────────────────

/**
 * Provisional line margin for a single order item.
 *
 *   lineMargin = (salePrice − unitCost) × quantity
 *
 * Returns 0 when unitCost is unknown — conservative placeholder that avoids
 * inflating margin figures until landed cost data is populated.
 */
export function computeLineMargin(params: {
  salePrice: Prisma.Decimal;
  unitCost: Prisma.Decimal | null;
  quantity: number;
}): Prisma.Decimal {
  const { salePrice, unitCost, quantity } = params;
  const cost = unitCost ?? ZERO;
  return salePrice.minus(cost).times(quantity);
}

/**
 * Sum landed costs across all order items.
 * Uses unitCost per unit × quantity; falls back to 0 for unknown costs.
 */
export function sumLandedCosts(
  items: Array<{ quantity: number; unitCost: Prisma.Decimal | null }>
): Prisma.Decimal {
  return items.reduce(
    (acc, item) => acc.plus((item.unitCost ?? ZERO).times(item.quantity)),
    new Prisma.Decimal("0")
  );
}

// ── Product-level economics ───────────────────────────────────────────────────

/**
 * Compute provisional gross margin target for a product.
 *
 *   grossMarginTarget = (targetPrice − landedCost) / targetPrice
 *
 * Returns null when either input is missing or targetPrice is zero.
 * This is a Float (not Decimal) because it represents a ratio, not a money amount.
 */
export function computeGrossMarginTarget(
  landedCost: number | null | undefined,
  targetPrice: number | null | undefined
): number | null {
  if (landedCost == null || targetPrice == null || targetPrice <= 0) return null;
  return (targetPrice - landedCost) / targetPrice;
}

// ── Order-level economics ─────────────────────────────────────────────────────

/**
 * Provisional order-level margin.
 *
 *   netMargin = (subtotal − discounts) − landedCostTotal − fulfillmentCostTotal
 *
 * Uses DEFAULT_FULFILLMENT_COST when fulfillmentCostTotal is not supplied.
 * adCostAllocated is a Phase 5+ concern and is excluded here.
 */
export function computeOrderMargin(params: {
  subtotal: Prisma.Decimal;
  discounts: Prisma.Decimal;
  landedCostTotal: Prisma.Decimal;
  fulfillmentCostTotal?: Prisma.Decimal;
}): {
  fulfillmentCostTotal: Prisma.Decimal;
  netMargin: Prisma.Decimal;
} {
  const fulfillmentCostTotal =
    params.fulfillmentCostTotal ?? DEFAULT_FULFILLMENT_COST;

  const netMargin = params.subtotal
    .minus(params.discounts)
    .minus(params.landedCostTotal)
    .minus(fulfillmentCostTotal);

  return { fulfillmentCostTotal, netMargin };
}
