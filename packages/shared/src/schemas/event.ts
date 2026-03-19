import { z } from "zod";
import { EventProcessingStatus } from "../enums.js";

export const EventSchema = z.object({
  id: z.string().uuid(),
  entityType: z.string(),
  entityId: z.string().nullable(),
  sourceSystem: z.string(),
  eventName: z.string(),
  payloadJson: z.record(z.string(), z.unknown()).nullable(),
  occurredAt: z.coerce.date(),
  receivedAt: z.coerce.date(),
  idempotencyKey: z.string().nullable(),
  processingStatus: z.enum(Object.values(EventProcessingStatus) as [string, ...string[]]),
});

export const AuditLogSchema = z.object({
  id: z.string().uuid(),
  entityType: z.string(),
  entityId: z.string(),
  action: z.string(),
  actorType: z.string(),
  actorRef: z.string().nullable(),
  beforeJson: z.record(z.string(), z.unknown()).nullable(),
  afterJson: z.record(z.string(), z.unknown()).nullable(),
  createdAt: z.coerce.date(),
});

export type Event = z.infer<typeof EventSchema>;
export type AuditLog = z.infer<typeof AuditLogSchema>;
