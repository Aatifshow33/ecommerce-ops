/**
 * Idempotency utility.
 * Checks whether an inbound event with a given key has already been processed.
 * Returns the existing event record if found, null otherwise.
 *
 * Usage:
 *   const existing = await checkIdempotency(db, key);
 *   if (existing) return reply.send(ok({ replayed: true }));
 */

import type { PrismaClient, Event } from "@prisma/client";

export async function checkIdempotency(
  db: PrismaClient,
  key: string
): Promise<Event | null> {
  return db.event.findUnique({ where: { idempotencyKey: key } });
}

export async function markProcessed(
  db: PrismaClient,
  key: string
): Promise<void> {
  await db.event.updateMany({
    where: { idempotencyKey: key },
    data: { processingStatus: "processed" },
  });
}

export async function markFailed(
  db: PrismaClient,
  key: string
): Promise<void> {
  await db.event.updateMany({
    where: { idempotencyKey: key },
    data: { processingStatus: "failed" },
  });
}
