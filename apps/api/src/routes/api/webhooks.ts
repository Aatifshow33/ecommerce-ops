/**
 * Shopify webhook ingestion — Phase 4.
 *
 * Flow for POST /api/webhooks/shopify:
 *   1. Capture raw body as Buffer (custom content-type parser, scoped here only)
 *   2. Validate required Shopify headers
 *   3. Verify HMAC-SHA256 signature (skipped with a warning if secret not configured)
 *   4. Parse JSON body
 *   5. Idempotency check — skip if already processed, retry if previously failed
 *   6. Persist Event record (status = processing)
 *   7. Create WorkflowRun
 *   8. Dispatch to ingestion handler by X-Shopify-Topic
 *   9. Mark Event processed + complete WorkflowRun
 *  10. Return 202 (Shopify requires a 2xx within 5 s)
 *
 * On processing error: mark Event failed, fail WorkflowRun, return 500 so
 * Shopify retries with exponential back-off.
 */

import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ok, err } from "../../lib/response.js";
import { verifyShopifyHmac } from "../../lib/utils/shopify-verify.js";
import { createRun, completeRun, failRun } from "../../lib/utils/workflow.js";
import {
  upsertCustomerFromWebhook,
  ingestOrderFromWebhook,
  type ShopifyCustomerPayload,
  type ShopifyOrderPayload,
} from "../../lib/services/shopify-ingestion.js";

// ── Shopify header schema ─────────────────────────────────────────────────────

const ShopifyHeaderSchema = z.object({
  "x-shopify-topic": z.string(),
  "x-shopify-hmac-sha256": z.string().optional(),
  "x-shopify-webhook-id": z.string().optional(),
});

// ── Shopify payload schemas (runtime validation) ──────────────────────────────

const ShopifyCustomerSchema = z.object({
  id: z.number(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  accepts_marketing: z.boolean().optional(),
});

const ShopifyLineItemSchema = z.object({
  id: z.number(),
  product_id: z.number().nullable().optional(),
  variant_id: z.number().nullable().optional(),
  title: z.string(),
  quantity: z.number(),
  price: z.string(),
  sku: z.string().nullable().optional(),
});

const ShopifyOrderSchema = z.object({
  id: z.number(),
  order_number: z.number(),
  email: z.string().nullable().optional(),
  customer: ShopifyCustomerSchema.nullable().optional(),
  line_items: z.array(ShopifyLineItemSchema).default([]),
  subtotal_price: z.string(),
  total_price: z.string(),
  total_discounts: z.string().optional().default("0"),
  total_tax: z.string().optional().default("0"),
  financial_status: z.string().nullable().optional(),
  fulfillment_status: z.string().nullable().optional(),
  currency: z.string().optional().default("USD"),
  created_at: z.string(),
});

// ── Plugin ────────────────────────────────────────────────────────────────────

const webhooksRoute: FastifyPluginAsync = async (fastify) => {
  /**
   * Override the JSON content-type parser within this plugin scope only.
   *
   * Captures the raw request body as a Buffer so we can run HMAC verification
   * before any JSON parsing.  Because this plugin does NOT use fp(), Fastify
   * keeps it encapsulated — the override has no effect on any other route.
   */
  fastify.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    function (_req, body, done) {
      done(null, body);
    }
  );

  // ── POST /api/webhooks/shopify ────────────────────────────────────────────
  fastify.post<{ Body: Buffer }>("/shopify", async (request, reply) => {
    const rawBody = request.body ?? Buffer.alloc(0);

    // ── 1. Parse + validate required Shopify headers ──────────────────────
    const headersParsed = ShopifyHeaderSchema.safeParse(request.headers);
    if (!headersParsed.success) {
      return reply
        .status(400)
        .send(err("Missing required Shopify headers", headersParsed.error.issues));
    }

    const {
      "x-shopify-topic": topic,
      "x-shopify-hmac-sha256": hmacHeader,
      "x-shopify-webhook-id": webhookId,
    } = headersParsed.data;

    // ── 2. HMAC signature verification ────────────────────────────────────
    const webhookSecret = fastify.config.SHOPIFY_WEBHOOK_SECRET;

    if (webhookSecret) {
      if (!hmacHeader) {
        return reply
          .status(401)
          .send(err("Missing X-Shopify-Hmac-Sha256 header"));
      }
      if (!verifyShopifyHmac(webhookSecret, rawBody, hmacHeader)) {
        fastify.log.warn({ topic }, "Shopify webhook HMAC verification failed");
        return reply.status(401).send(err("Invalid Shopify webhook signature"));
      }
    } else {
      fastify.log.warn(
        "SHOPIFY_WEBHOOK_SECRET not configured — HMAC verification skipped (dev mode)"
      );
    }

    // ── 3. Deserialise payload ─────────────────────────────────────────────
    let parsedBody: unknown;
    try {
      parsedBody = JSON.parse(rawBody.toString("utf8")) as unknown;
    } catch {
      return reply.status(400).send(err("Webhook payload is not valid JSON"));
    }

    // ── 4. Validate payload for handled topics before idempotency/workflows ─
    let orderPayload: ShopifyOrderPayload | null = null;
    let customerPayload: ShopifyCustomerPayload | null = null;

    if (
      topic === "orders/create" ||
      topic === "orders/paid" ||
      topic === "orders/updated"
    ) {
      const orderParsed = ShopifyOrderSchema.safeParse(parsedBody);
      if (!orderParsed.success) {
        return reply
          .status(400)
          .send(err("Invalid Shopify order payload", orderParsed.error.issues));
      }
      orderPayload = orderParsed.data;

      const customerEmail = orderPayload.customer?.email ?? orderPayload.email ?? null;
      if (!customerEmail) {
        return reply
          .status(400)
          .send(err("Order webhook payload must include a customer email"));
      }
    } else if (topic === "customers/create" || topic === "customers/update") {
      const customerParsed = ShopifyCustomerSchema.safeParse(parsedBody);
      if (!customerParsed.success) {
        return reply
          .status(400)
          .send(
            err("Invalid Shopify customer payload", customerParsed.error.issues)
          );
      }
      customerPayload = customerParsed.data;
    }

    // ── 5. Idempotency ─────────────────────────────────────────────────────
    //  Key preference: Shopify's own webhook ID -> topic + body fingerprint.
    const idempotencyKey =
      webhookId ?? `${topic}:${rawBody.toString("base64").slice(0, 64)}`;

    const existingEvent = await fastify.db.event.findUnique({
      where: { idempotencyKey },
    });

    if (existingEvent) {
      const status = existingEvent.processingStatus;

      if (status === "processed" || status === "skipped") {
        fastify.log.info(
          { idempotencyKey, topic },
          "Duplicate webhook — already processed"
        );
        return reply
          .status(200)
          .send(ok({ replayed: true, processing: "skipped" }));
      }

      if (status === "processing") {
        return reply
          .status(202)
          .send(ok({ received: true, processing: "in_progress" }));
      }

      // status === "failed" — retry path: reset to processing
      await fastify.db.event.update({
        where: { id: existingEvent.id },
        data: { processingStatus: "processing" },
      });
    }

    // ── 6. Persist inbound Event ───────────────────────────────────────────
    const event = existingEvent
      ? existingEvent
      : await fastify.db.event.create({
          data: {
            entityType: "webhook",
            entityId: null,
            sourceSystem: "shopify",
            eventName: `webhook/${topic}`,
            payloadJson: parsedBody as Prisma.InputJsonValue,
            occurredAt: new Date(),
            idempotencyKey,
            processingStatus: "processing",
          },
        });

    // ── 7. Create WorkflowRun ──────────────────────────────────────────────
    const run = await createRun(
      fastify.db,
      `shopify/${topic}`,
      "webhook",
      idempotencyKey
    );

    // ── 8. Dispatch by topic ───────────────────────────────────────────────
    try {
      if (
        topic === "orders/create" ||
        topic === "orders/paid" ||
        topic === "orders/updated"
      ) {
        if (!orderPayload) {
          throw new Error("Order webhook payload missing after validation");
        }

        const customerEmail =
          orderPayload.customer?.email ?? orderPayload.email ?? null;
        if (!customerEmail) {
          throw new Error("Order webhook payload missing customer email after validation");
        }

        let customer;
        if (orderPayload.customer?.id) {
          customer = await upsertCustomerFromWebhook(fastify.db, {
            id: orderPayload.customer.id,
            email: customerEmail,
            phone: orderPayload.customer.phone,
            accepts_marketing: orderPayload.customer.accepts_marketing,
          });
        } else {
          const byEmail = await fastify.db.customer.findUnique({
            where: { email: customerEmail },
          });
          customer =
            byEmail ??
            (await fastify.db.customer.create({
              data: {
                email: customerEmail,
                sourceChannel: "shopify",
                emailConsent: false,
              },
            }));
        }

        const ingestedOrder = await ingestOrderFromWebhook(
          fastify.db,
          customer,
          orderPayload
        );

        await fastify.db.event.update({
          where: { id: event.id },
          data: {
            entityId: ingestedOrder.id,
            processingStatus: "processed",
          },
        });
      } else if (
        topic === "customers/create" ||
        topic === "customers/update"
      ) {
        if (!customerPayload) {
          throw new Error("Customer webhook payload missing after validation");
        }

        if (!customerPayload.email) {
          fastify.log.warn({ topic }, "Customer webhook has no email — skipping");
          await fastify.db.event.update({
            where: { id: event.id },
            data: { processingStatus: "skipped" },
          });
          await completeRun(fastify.db, run.id);
          return reply
            .status(202)
            .send(ok({ received: true, processing: "skipped" }));
        }

        const customer = await upsertCustomerFromWebhook(fastify.db, {
          id: customerPayload.id,
          email: customerPayload.email,
          phone: customerPayload.phone,
          accepts_marketing: customerPayload.accepts_marketing,
        });

        await fastify.db.event.update({
          where: { id: event.id },
          data: { entityId: customer.id, processingStatus: "processed" },
        });
      } else {
        fastify.log.info(
          { topic },
          "Shopify webhook topic not handled in Phase 4 — storing only"
        );
        await fastify.db.event.update({
          where: { id: event.id },
          data: { processingStatus: "skipped" },
        });
        await completeRun(fastify.db, run.id);
        return reply
          .status(202)
          .send(ok({ received: true, processing: "skipped" }));
      }

      await completeRun(fastify.db, run.id);
      return reply
        .status(202)
        .send(ok({ received: true, processing: "complete" }));
    } catch (processingError) {
      const msg = String(processingError);
      fastify.log.error(
        { err: processingError, topic, idempotencyKey },
        "Shopify webhook processing failed"
      );
      await fastify.db.event.update({
        where: { id: event.id },
        data: { processingStatus: "failed" },
      });
      await failRun(fastify.db, run.id, msg);
      return reply
        .status(500)
        .send(err("Webhook processing failed — will retry"));
    }
  });

  // ── POST /api/webhooks/n8n — Phase 5 ─────────────────────────────────────
  fastify.post<{ Body: Buffer }>("/n8n", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 5"));
  });
};

export default webhooksRoute;
