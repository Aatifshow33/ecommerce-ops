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

// ── Gross-margin dispatch helpers ─────────────────────────────────────────────

/**
 * Resolve the grossMarginTarget value to persist on product CREATE.
 *
 * Explicit non-null value wins. Both null and undefined fall through to
 * auto-compute from economics inputs. This preserves the invariant that
 * a create request with null grossMarginTarget still gets a computed margin
 * when landedCost and targetPrice are present.
 */
export function resolveCreateGrossMarginTarget(data: {
  grossMarginTarget?: number | null;
  landedCost?: number | null;
  targetPrice?: number | null;
}): number | null {
  if (data.grossMarginTarget !== undefined && data.grossMarginTarget !== null) {
    return data.grossMarginTarget;
  }
  return computeGrossMarginTarget(data.landedCost, data.targetPrice);
}

/**
 * Resolve the grossMarginTarget value to patch on product UPDATE.
 *
 * Returns:
 *   - `number | null` when an explicit grossMarginTarget is in the patch (null = store null)
 *   - `number | null` when economics inputs changed (recomputed from merged values)
 *   - `undefined` when neither override nor economics fields appear in the patch
 *     (caller must NOT include grossMarginTarget in the update — preserve existing)
 *
 * Existing Prisma.Decimal values are converted through Number() before recompute,
 * preserving the current merge behavior.
 */
export function resolveUpdateGrossMarginTarget(
  data: {
    grossMarginTarget?: number | null;
    landedCost?: number | null;
    targetPrice?: number | null;
  },
  existing: {
    landedCost: Prisma.Decimal | null;
    targetPrice: Prisma.Decimal | null;
  }
): number | null | undefined {
  if (data.grossMarginTarget !== undefined) {
    return data.grossMarginTarget ?? null;
  }

  const touchesEconomics =
    data.landedCost !== undefined || data.targetPrice !== undefined;

  if (!touchesEconomics) return undefined;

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

  return computeGrossMarginTarget(newLandedCost, newTargetPrice);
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

  const grossMarginTarget = resolveCreateGrossMarginTarget(data);

  const record = await db.product.create({
    data: {
      candidateId: data.candidateId ?? null,
      supplierId: data.supplierId ?? null,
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

  const grossMarginTarget = resolveUpdateGrossMarginTarget(data, existing);

  // Use the "unchecked" update input so FK scalars (candidateId, supplierId)
  // can be assigned directly without requiring the nested relation syntax.
  const patch: Prisma.ProductUncheckedUpdateInput = {};

  if (data.candidateId !== undefined)    patch.candidateId = data.candidateId ?? null;
  if (data.supplierId !== undefined)     patch.supplierId = data.supplierId ?? null;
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
