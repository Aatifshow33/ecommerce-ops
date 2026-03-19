/**
 * Audit log utility.
 * Writes an immutable audit entry for any entity mutation.
 * Call after a successful DB write — never before.
 */

import { Prisma, type PrismaClient } from "@prisma/client";
import type { AuditAction, AuditActorType } from "@ecommerce-ops/shared";

export interface WriteAuditParams {
  db: PrismaClient;
  entityType: string;
  entityId: string;
  action: AuditAction;
  actorType: AuditActorType;
  actorRef?: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
}

export async function writeAudit(params: WriteAuditParams): Promise<void> {
  const { db, entityType, entityId, action, actorType, actorRef, before, after } =
    params;

  await db.auditLog.create({
    data: {
      entityType,
      entityId,
      action,
      actorType,
      actorRef: actorRef ?? null,
      beforeJson: before !== undefined ? (before as Prisma.InputJsonValue) : Prisma.DbNull,
      afterJson:  after  !== undefined ? (after  as Prisma.InputJsonValue) : Prisma.DbNull,
    },
  });
}
