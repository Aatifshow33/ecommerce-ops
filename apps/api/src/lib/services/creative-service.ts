/**
 * Creative asset service — Phase 9.
 *
 * Encapsulates write-side logic for CreativeAsset entities.
 * Route handlers remain thin and delegate here.
 */

import type { PrismaClient, CreativeAsset } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { CreateCreativeAsset, UpdateCreativeAsset } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";

// ── Helpers ───────────────────────────────────────────────────────────────────

function toDecimal(value: number | null | undefined): Prisma.Decimal | null {
  if (value == null) return null;
  return new Prisma.Decimal(value);
}

// ── Service functions ─────────────────────────────────────────────────────────

export async function createCreativeAsset(
  db: PrismaClient,
  data: CreateCreativeAsset
): Promise<CreativeAsset> {
  const record = await db.creativeAsset.create({
    data: {
      productId: data.productId,
      format: data.format as Prisma.CreativeAssetCreateInput["format"],
      angle: (data.angle ?? null) as Prisma.CreativeAssetCreateInput["angle"],
      hook: data.hook ?? null,
      primaryClaim: data.primaryClaim ?? null,
      status: (data.status ?? undefined) as Prisma.CreativeAssetCreateInput["status"],
      sourceFileUrl: data.sourceFileUrl ?? null,
      ctr: data.ctr ?? null,
      cvr: data.cvr ?? null,
      cpa: toDecimal(data.cpa),
      roas: data.roas ?? null,
      thumbstopRate: data.thumbstopRate ?? null,
    },
  });

  await writeAudit({
    db,
    entityType: "creative_asset",
    entityId: record.id,
    action: "create",
    actorType: "system",
    actorRef: "api",
    after: {
      productId: record.productId,
      format: record.format,
      status: record.status,
    },
  });

  return record;
}

export async function updateCreativeAsset(
  db: PrismaClient,
  id: string,
  data: UpdateCreativeAsset
): Promise<CreativeAsset | null> {
  const existing = await db.creativeAsset.findUnique({ where: { id } });
  if (!existing) return null;

  const patch: Prisma.CreativeAssetUpdateInput = {};

  if (data.format !== undefined)
    patch.format = data.format as Prisma.CreativeAssetUpdateInput["format"];
  if (data.angle !== undefined)
    patch.angle = (data.angle ?? null) as Prisma.CreativeAssetUpdateInput["angle"];
  if (data.hook !== undefined)       patch.hook = data.hook ?? null;
  if (data.primaryClaim !== undefined) patch.primaryClaim = data.primaryClaim ?? null;
  if (data.status !== undefined)
    patch.status = data.status as Prisma.CreativeAssetUpdateInput["status"];
  if (data.sourceFileUrl !== undefined) patch.sourceFileUrl = data.sourceFileUrl ?? null;
  if (data.ctr !== undefined)        patch.ctr = data.ctr ?? null;
  if (data.cvr !== undefined)        patch.cvr = data.cvr ?? null;
  if (data.cpa !== undefined)        patch.cpa = toDecimal(data.cpa);
  if (data.roas !== undefined)       patch.roas = data.roas ?? null;
  if (data.thumbstopRate !== undefined) patch.thumbstopRate = data.thumbstopRate ?? null;

  const updated = await db.creativeAsset.update({ where: { id }, data: patch });

  await writeAudit({
    db,
    entityType: "creative_asset",
    entityId: updated.id,
    action: "update",
    actorType: "system",
    actorRef: "api",
    before: { status: existing.status, format: existing.format },
    after: { status: updated.status, format: updated.format },
  });

  return updated;
}
