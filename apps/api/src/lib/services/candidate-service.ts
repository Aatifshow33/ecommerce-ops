/**
 * Product candidate service — Phase 5.
 *
 * Encapsulates all write-side logic for ProductCandidate entities.
 * Route handlers must remain thin and delegate here.
 *
 * - createCandidate: creates a new ProductCandidate, writes audit log
 * - updateCandidate: patches mutable fields, writes audit log; returns null if not found
 */

import type { PrismaClient, ProductCandidate } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { CreateProductCandidate, UpdateProductCandidate } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";

// ── Input mappers ─────────────────────────────────────────────────────────────
// Translate Zod-inferred types (string enums) to Prisma-typed inputs.

function toCreateInput(
  data: CreateProductCandidate
): Prisma.ProductCandidateCreateInput {
  return {
    source: data.source,
    normalizedName: data.normalizedName,
    productFamily: data.productFamily,
    sourceUrl: data.sourceUrl ?? null,
    discoveredAt: data.discoveredAt,
    problemStatement: data.problemStatement ?? null,
    targetAudience: data.targetAudience ?? null,
    estimatedPriceBand: data.estimatedPriceBand ?? null,
    estimatedMarginBand: data.estimatedMarginBand ?? null,
    shippingRisk: (data.shippingRisk ?? null) as Prisma.ProductCandidateCreateInput["shippingRisk"],
    policyRisk: (data.policyRisk ?? null) as Prisma.ProductCandidateCreateInput["policyRisk"],
    saturationScore: data.saturationScore ?? null,
    demandScore: data.demandScore ?? null,
    visualDemoScore: data.visualDemoScore ?? null,
    overallScore: data.overallScore ?? null,
    status: (data.status ?? undefined) as Prisma.ProductCandidateCreateInput["status"],
    notes: data.notes ?? null,
  };
}

function toUpdateInput(
  data: UpdateProductCandidate
): Prisma.ProductCandidateUpdateInput {
  const patch: Prisma.ProductCandidateUpdateInput = {};

  if (data.source !== undefined)           patch.source = data.source;
  if (data.normalizedName !== undefined)   patch.normalizedName = data.normalizedName;
  if (data.productFamily !== undefined)    patch.productFamily = data.productFamily;
  if (data.sourceUrl !== undefined)        patch.sourceUrl = data.sourceUrl ?? null;
  if (data.discoveredAt !== undefined)     patch.discoveredAt = data.discoveredAt;
  if (data.problemStatement !== undefined) patch.problemStatement = data.problemStatement ?? null;
  if (data.targetAudience !== undefined)   patch.targetAudience = data.targetAudience ?? null;
  if (data.estimatedPriceBand !== undefined)
    patch.estimatedPriceBand = data.estimatedPriceBand ?? null;
  if (data.estimatedMarginBand !== undefined)
    patch.estimatedMarginBand = data.estimatedMarginBand ?? null;
  if (data.shippingRisk !== undefined)
    patch.shippingRisk = (data.shippingRisk ?? null) as Prisma.ProductCandidateUpdateInput["shippingRisk"];
  if (data.policyRisk !== undefined)
    patch.policyRisk = (data.policyRisk ?? null) as Prisma.ProductCandidateUpdateInput["policyRisk"];
  if (data.saturationScore !== undefined)  patch.saturationScore = data.saturationScore ?? null;
  if (data.demandScore !== undefined)      patch.demandScore = data.demandScore ?? null;
  if (data.visualDemoScore !== undefined)  patch.visualDemoScore = data.visualDemoScore ?? null;
  if (data.overallScore !== undefined)     patch.overallScore = data.overallScore ?? null;
  if (data.status !== undefined)
    patch.status = data.status as Prisma.ProductCandidateUpdateInput["status"];
  if (data.notes !== undefined)            patch.notes = data.notes ?? null;

  return patch;
}

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Create a new ProductCandidate and write an audit log entry.
 */
export async function createCandidate(
  db: PrismaClient,
  data: CreateProductCandidate
): Promise<ProductCandidate> {
  const record = await db.productCandidate.create({
    data: toCreateInput(data),
  });

  await writeAudit({
    db,
    entityType: "product_candidate",
    entityId: record.id,
    action: "create",
    actorType: "system",
    actorRef: "api",
    after: {
      source: record.source,
      normalizedName: record.normalizedName,
      productFamily: record.productFamily,
      status: record.status,
    },
  });

  return record;
}

/**
 * Patch a ProductCandidate by id.
 *
 * Returns the updated record, or null if the id does not exist.
 * Only fields present in `data` are updated (others are left unchanged).
 */
export async function updateCandidate(
  db: PrismaClient,
  id: string,
  data: UpdateProductCandidate
): Promise<ProductCandidate | null> {
  const existing = await db.productCandidate.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await db.productCandidate.update({
    where: { id },
    data: toUpdateInput(data),
  });

  await writeAudit({
    db,
    entityType: "product_candidate",
    entityId: updated.id,
    action: "update",
    actorType: "system",
    actorRef: "api",
    before: {
      status: existing.status,
      overallScore: existing.overallScore,
      normalizedName: existing.normalizedName,
    },
    after: {
      status: updated.status,
      overallScore: updated.overallScore,
      normalizedName: updated.normalizedName,
    },
  });

  return updated;
}
