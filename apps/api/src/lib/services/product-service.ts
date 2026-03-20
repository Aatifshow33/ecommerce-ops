/**
 * Product service — Phase 5.
 *
 * Encapsulates all write-side logic for Product entities.
 * Route handlers must remain thin and delegate here.
 *
 * Economics integration:
 *   - On create: grossMarginTarget is auto-computed from landedCost + targetPrice
 *     if both are provided (can be overridden by an explicit value in the body).
 *   - On update: grossMarginTarget is recomputed whenever landedCost or targetPrice
 *     changes. Explicit body value always wins.
 */

import type { PrismaClient, Product } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { CreateProduct, UpdateProduct } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";
import { computeGrossMarginTarget } from "./economics.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Convert number | null | undefined to Prisma.Decimal | null */
function toDecimal(value: number | null | undefined): Prisma.Decimal | null {
  if (value == null) return null;
  return new Prisma.Decimal(value);
}

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Create a new Product.
 *
 * Auto-computes grossMarginTarget from landedCost and targetPrice unless
 * the caller provides an explicit grossMarginTarget in the request body.
 * Writes an audit log entry.
 */
export async function createProduct(
  db: PrismaClient,
  data: CreateProduct
): Promise<Product> {
  const landedCost = toDecimal(data.landedCost);
  const targetPrice = toDecimal(data.targetPrice);
  const compareAtPrice = toDecimal(data.compareAtPrice);

  // Prefer explicit value; fall back to computed provisional margin
  const grossMarginTarget =
    data.grossMarginTarget !== undefined && data.grossMarginTarget !== null
      ? data.grossMarginTarget
      : computeGrossMarginTarget(data.landedCost, data.targetPrice);

  const record = await db.product.create({
    data: {
      candidateId: data.candidateId ?? null,
      supplierId: data.supplierId ?? null,
      shopifyProductId: data.shopifyProductId ?? null,
      sku: data.sku,
      title: data.title,
      offerName: data.offerName ?? null,
      category: data.category ?? null,
      weightGrams: data.weightGrams ?? null,
      landedCost,
      targetPrice,
      compareAtPrice,
      grossMarginTarget,
      returnRisk: (data.returnRisk ?? null) as Prisma.ProductCreateInput["returnRisk"],
      status: (data.status ?? undefined) as Prisma.ProductCreateInput["status"],
    },
  });

  await writeAudit({
    db,
    entityType: "product",
    entityId: record.id,
    action: "create",
    actorType: "system",
    actorRef: "api",
    after: {
      sku: record.sku,
      title: record.title,
      status: record.status,
      landedCost: record.landedCost?.toString() ?? null,
      targetPrice: record.targetPrice?.toString() ?? null,
      grossMarginTarget: record.grossMarginTarget,
    },
  });

  return record;
}

/**
 * Patch a Product by id.
 *
 * Returns the updated record, or null if the id does not exist.
 * Only fields present in `data` are updated.
 * grossMarginTarget is recomputed when landedCost or targetPrice changes;
 * an explicit grossMarginTarget in the body always wins.
 */
export async function updateProduct(
  db: PrismaClient,
  id: string,
  data: UpdateProduct
): Promise<Product | null> {
  const existing = await db.product.findUnique({ where: { id } });
  if (!existing) return null;

  // Determine updated economics fields (use new value if provided, else existing)
  const touchesEconomics =
    data.landedCost !== undefined || data.targetPrice !== undefined;

  const newLandedCost =
    data.landedCost !== undefined
      ? data.landedCost
      : existing.landedCost != null
      ? Number(existing.landedCost)
      : null;

  const newTargetPrice =
    data.targetPrice !== undefined
      ? data.targetPrice
      : existing.targetPrice != null
      ? Number(existing.targetPrice)
      : null;

  // Explicit override wins; recompute only when economics fields changed
  const grossMarginTarget =
    data.grossMarginTarget !== undefined
      ? (data.grossMarginTarget ?? null)
      : touchesEconomics
      ? computeGrossMarginTarget(newLandedCost, newTargetPrice)
      : undefined; // undefined = don't include in update

  // Use the "unchecked" update input so FK scalars (candidateId, supplierId)
  // can be assigned directly without requiring the nested relation syntax.
  const patch: Prisma.ProductUncheckedUpdateInput = {};

  if (data.candidateId !== undefined)    patch.candidateId = data.candidateId ?? null;
  if (data.supplierId !== undefined)     patch.supplierId = data.supplierId ?? null;
  if (data.shopifyProductId !== undefined)
    patch.shopifyProductId = data.shopifyProductId ?? null;
  if (data.sku !== undefined)            patch.sku = data.sku;
  if (data.title !== undefined)          patch.title = data.title;
  if (data.offerName !== undefined)      patch.offerName = data.offerName ?? null;
  if (data.category !== undefined)       patch.category = data.category ?? null;
  if (data.weightGrams !== undefined)    patch.weightGrams = data.weightGrams ?? null;
  if (data.landedCost !== undefined)     patch.landedCost = toDecimal(data.landedCost);
  if (data.targetPrice !== undefined)    patch.targetPrice = toDecimal(data.targetPrice);
  if (data.compareAtPrice !== undefined) patch.compareAtPrice = toDecimal(data.compareAtPrice);
  if (data.returnRisk !== undefined)
    patch.returnRisk = (data.returnRisk ?? null) as Prisma.ProductUncheckedUpdateInput["returnRisk"];
  if (data.status !== undefined)
    patch.status = data.status as Prisma.ProductUncheckedUpdateInput["status"];
  if (grossMarginTarget !== undefined)   patch.grossMarginTarget = grossMarginTarget;

  const updated = await db.product.update({ where: { id }, data: patch });

  await writeAudit({
    db,
    entityType: "product",
    entityId: updated.id,
    action: "update",
    actorType: "system",
    actorRef: "api",
    before: {
      status: existing.status,
      sku: existing.sku,
      landedCost: existing.landedCost?.toString() ?? null,
      targetPrice: existing.targetPrice?.toString() ?? null,
      grossMarginTarget: existing.grossMarginTarget,
    },
    after: {
      status: updated.status,
      sku: updated.sku,
      landedCost: updated.landedCost?.toString() ?? null,
      targetPrice: updated.targetPrice?.toString() ?? null,
      grossMarginTarget: updated.grossMarginTarget,
    },
  });

  return updated;
}
