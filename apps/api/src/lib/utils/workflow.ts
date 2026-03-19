/**
 * Workflow run utility.
 * Creates and updates WorkflowRun records without containing business logic.
 *
 * Usage:
 *   const run = await createRun(db, "candidate-scoring-pipeline", "scheduled");
 *   try { ... }
 *   catch (e) { await failRun(db, run.id, String(e)); throw e; }
 *   await completeRun(db, run.id);
 */

import type { PrismaClient, WorkflowRun } from "@prisma/client";
import type { TriggerType } from "@ecommerce-ops/shared";

export async function createRun(
  db: PrismaClient,
  workflowName: string,
  triggerType: TriggerType,
  triggerRef?: string
): Promise<WorkflowRun> {
  return db.workflowRun.create({
    data: {
      workflowName,
      triggerType,
      triggerRef: triggerRef ?? null,
      status: "running",
      startedAt: new Date(),
    },
  });
}

export async function completeRun(
  db: PrismaClient,
  id: string
): Promise<WorkflowRun> {
  return db.workflowRun.update({
    where: { id },
    data: { status: "completed", completedAt: new Date() },
  });
}

export async function failRun(
  db: PrismaClient,
  id: string,
  errorMessage: string
): Promise<WorkflowRun> {
  return db.workflowRun.update({
    where: { id },
    data: { status: "failed", completedAt: new Date(), errorMessage },
  });
}
