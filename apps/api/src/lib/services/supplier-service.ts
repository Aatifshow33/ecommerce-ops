/**
 * Supplier service — Phase 7.
 *
 * Encapsulates all write-side logic for Supplier entities.
 * Route handlers must remain thin and delegate here.
 *
 * - createSupplier: creates a new Supplier, writes audit log
 * - updateSupplier: patches mutable fields, writes audit log; returns null if not found
 */

import type { PrismaClient, Supplier } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { CreateSupplier, UpdateSupplier } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";

function toDecimal(value: number | null | undefined): Prisma.Decimal | null {
  if (value == null) return null;
  return new Prisma.Decimal(value);
}

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Create a new Supplier and write an audit log entry.
 */
export async function createSupplier(
  db: PrismaClient,
  data: CreateSupplier
): Promise<Supplier> {
  const record = await db.supplier.create({
    data: {
      productFamily: data.productFamily,
      supplierName: data.supplierName,
      country: data.country,
      contactName: data.contactName ?? null,
      contactEmail: data.contactEmail ?? null,
      moq: data.moq ?? null,
      unitCost: toDecimal(data.unitCost),
      packagingCost: toDecimal(data.packagingCost),
      shippingCostEstimate: toDecimal(data.shippingCostEstimate),
      leadTimeDays: data.leadTimeDays ?? null,
      defectRateEstimate: data.defectRateEstimate ?? null,
      sampleStatus: (data.sampleStatus ?? undefined) as Prisma.SupplierCreateInput["sampleStatus"],
      verificationStatus: (data.verificationStatus ?? undefined) as Prisma.SupplierCreateInput["verificationStatus"],
      paymentTerms: data.paymentTerms ?? null,
      incoterms: data.incoterms ?? null,
      notes: data.notes ?? null,
    },
  });

  await writeAudit({
    db,
    entityType: "supplier",
    entityId: record.id,
    action: "create",
    actorType: "system",
    actorRef: "api",
    after: {
      supplierName: record.supplierName,
      country: record.country,
      productFamily: record.productFamily,
      verificationStatus: record.verificationStatus,
    },
  });

  return record;
}

/**
 * Patch a Supplier by id.
 *
 * Returns the updated record, or null if the id does not exist.
 * Only fields present in `data` are updated (others are left unchanged).
 */
export async function updateSupplier(
  db: PrismaClient,
  id: string,
  data: UpdateSupplier
): Promise<Supplier | null> {
  const existing = await db.supplier.findUnique({ where: { id } });
  if (!existing) return null;

  const patch: Prisma.SupplierUpdateInput = {};

  if (data.productFamily !== undefined)      patch.productFamily = data.productFamily;
  if (data.supplierName !== undefined)       patch.supplierName = data.supplierName;
  if (data.country !== undefined)            patch.country = data.country;
  if (data.contactName !== undefined)        patch.contactName = data.contactName ?? null;
  if (data.contactEmail !== undefined)       patch.contactEmail = data.contactEmail ?? null;
  if (data.moq !== undefined)                patch.moq = data.moq ?? null;
  if (data.unitCost !== undefined)           patch.unitCost = toDecimal(data.unitCost);
  if (data.packagingCost !== undefined)      patch.packagingCost = toDecimal(data.packagingCost);
  if (data.shippingCostEstimate !== undefined)
    patch.shippingCostEstimate = toDecimal(data.shippingCostEstimate);
  if (data.leadTimeDays !== undefined)       patch.leadTimeDays = data.leadTimeDays ?? null;
  if (data.defectRateEstimate !== undefined) patch.defectRateEstimate = data.defectRateEstimate ?? null;
  if (data.sampleStatus !== undefined)
    patch.sampleStatus = data.sampleStatus as Prisma.SupplierUpdateInput["sampleStatus"];
  if (data.verificationStatus !== undefined)
    patch.verificationStatus = data.verificationStatus as Prisma.SupplierUpdateInput["verificationStatus"];
  if (data.paymentTerms !== undefined)       patch.paymentTerms = data.paymentTerms ?? null;
  if (data.incoterms !== undefined)          patch.incoterms = data.incoterms ?? null;
  if (data.notes !== undefined)              patch.notes = data.notes ?? null;

  const updated = await db.supplier.update({ where: { id }, data: patch });

  await writeAudit({
    db,
    entityType: "supplier",
    entityId: updated.id,
    action: "update",
    actorType: "system",
    actorRef: "api",
    before: {
      supplierName: existing.supplierName,
      verificationStatus: existing.verificationStatus,
      sampleStatus: existing.sampleStatus,
      country: existing.country,
    },
    after: {
      supplierName: updated.supplierName,
      verificationStatus: updated.verificationStatus,
      sampleStatus: updated.sampleStatus,
      country: updated.country,
    },
  });

  return updated;
}
