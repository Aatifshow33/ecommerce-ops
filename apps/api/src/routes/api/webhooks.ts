/**
 * Webhook entrypoints — Phase 3 skeleton only.
 * Route structure is established; processing logic is Phase 4+.
 *
 * Incoming webhooks are stored as Event records for audit and idempotency.
 * No business processing logic is invoked here yet.
 */

import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ok, err } from "../../lib/response.js";

const WebhookHeaderSchema = z.object({
  "idempotency-key": z.string().optional(),
});

const webhooksRoute: FastifyPluginAsync = async (fastify) => {
  // POST /api/webhooks/shopify
  // Skeleton: accepts the payload, records an Event, returns 200.
  // Full ingestion pipeline is Phase 4.
  fastify.post<{ Body: unknown }>("/shopify", async (request, reply) => {
    const headers = WebhookHeaderSchema.safeParse(request.headers);
    const idempotencyKey = headers.success
      ? (headers.data["idempotency-key"] ?? null)
      : null;

    // Record inbound event for audit — no processing logic yet.
    await fastify.db.event.create({
      data: {
        entityType: "webhook",
        entityId: null,
        sourceSystem: "shopify",
        eventName: "webhook/received",
        payloadJson:
          request.body !== null && request.body !== undefined
            ? (request.body as Prisma.InputJsonValue)
            : Prisma.DbNull,
        occurredAt: new Date(),
        idempotencyKey,
        processingStatus: "received",
      },
    });

    return reply.status(202).send(ok({ received: true, processing: "queued" }));
  });

  // POST /api/webhooks/n8n
  // Skeleton: n8n callback endpoint — Phase 4.
  fastify.post<{ Body: unknown }>("/n8n", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default webhooksRoute;
