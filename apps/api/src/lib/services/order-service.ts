/**
 * Order service — Phase 8.
 *
 * Encapsulates operator-driven write mutations for Order entities.
 * Only operator-mutable fields are exposed: fulfillmentStatus, riskStatus.
 * financialStatus is payment-processor driven and excluded.
 *
 * Each mutation is wrapped in a WorkflowRun for visibility in the
 * workflow-runs dashboard, and an AuditLog for the audit trail.
 */

import type { PrismaClient, Order } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { UpdateOrder } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";
import { createRun, completeRun, failRun } from "../utils/workflow.js";

/**
 * Patch operator-mutable fields on an Order.
 *
 * Returns the updated record, or null if the id does not exist.
 * Wraps the mutation in a WorkflowRun + AuditLog.
 */
export async function updateOrder(
  db: PrismaClient,
  id: string,
  data: UpdateOrder
): Promise<Order | null> {
  const existing = await db.order.findUnique({ where: { id } });
  if (!existing) return null;

  const patch: Prisma.OrderUpdateInput = {};

  if (data.fulfillmentStatus !== undefined) {
    patch.fulfillmentStatus =
      data.fulfillmentStatus as Prisma.OrderUpdateInput["fulfillmentStatus"];
  }
  if (data.riskStatus !== undefined) {
    patch.riskStatus =
      data.riskStatus as Prisma.OrderUpdateInput["riskStatus"];
  }

  const run = await createRun(db, "order-update", "manual", id);

  try {
    const updated = await db.order.update({ where: { id }, data: patch });

    await writeAudit({
      db,
      entityType: "order",
      entityId: updated.id,
      action: "update",
      actorType: "system",
      actorRef: "api",
      before: {
        fulfillmentStatus: existing.fulfillmentStatus,
        riskStatus: existing.riskStatus,
      },
      after: {
        fulfillmentStatus: updated.fulfillmentStatus,
        riskStatus: updated.riskStatus,
      },
    });

    await completeRun(db, run.id);
    return updated;
  } catch (e) {
    await failRun(db, run.id, String(e));
    throw e;
  }
}
