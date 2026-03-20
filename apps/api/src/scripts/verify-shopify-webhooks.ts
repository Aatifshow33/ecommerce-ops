import assert from "node:assert/strict";
import crypto from "node:crypto";
import { buildApp } from "../app.js";

function sign(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload).digest("base64");
}

async function main() {
  const secret = "phase4-webhook-secret";
  process.env["SHOPIFY_WEBHOOK_SECRET"] = secret;

  const app = await buildApp();
  await app.ready();

  const suffix = `${Date.now()}`;
  const validWebhookId = `verify-valid-${suffix}`;
  const invalidHmacWebhookId = `verify-invalid-hmac-${suffix}`;
  const invalidPayloadWebhookId = `verify-invalid-payload-${suffix}`;
  const orderId = 980000000000 + Number(suffix.slice(-6));
  const customerId = 970000000000 + Number(suffix.slice(-6));
  const orderEmail = `phase4-shopify-${suffix}@example.com`;

  const validPayload = {
    id: orderId,
    order_number: 4100,
    email: orderEmail,
    customer: {
      id: customerId,
      email: orderEmail,
      phone: null,
      accepts_marketing: true,
    },
    line_items: [],
    subtotal_price: "49.99",
    total_price: "54.99",
    total_discounts: "0",
    total_tax: "5.00",
    financial_status: "paid",
    fulfillment_status: null,
    currency: "USD",
    created_at: "2026-03-19T12:00:00Z",
  };

  const invalidPayload = {
    ...validPayload,
    id: orderId + 1,
    order_number: "4101",
    email: `phase4-invalid-${suffix}@example.com`,
    customer: {
      ...validPayload.customer,
      id: customerId + 1,
      email: `phase4-invalid-${suffix}@example.com`,
    },
  };

  const validRawBody = JSON.stringify(validPayload);
  const invalidRawBody = JSON.stringify(invalidPayload);

  try {
    await app.db.orderItem.deleteMany({
      where: { order: { shopifyOrderId: { in: [String(orderId), String(orderId + 1)] } } },
    });
    await app.db.order.deleteMany({
      where: { shopifyOrderId: { in: [String(orderId), String(orderId + 1)] } },
    });
    await app.db.customer.deleteMany({
      where: {
        OR: [
          { shopifyCustomerId: String(customerId) },
          { shopifyCustomerId: String(customerId + 1) },
          { email: orderEmail },
          { email: `phase4-invalid-${suffix}@example.com` },
        ],
      },
    });
    await app.db.event.deleteMany({
      where: {
        idempotencyKey: {
          in: [validWebhookId, invalidHmacWebhookId, invalidPayloadWebhookId],
        },
      },
    });
    await app.db.workflowRun.deleteMany({
      where: {
        triggerRef: {
          in: [validWebhookId, invalidHmacWebhookId, invalidPayloadWebhookId],
        },
      },
    });

    const invalidHmacResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/shopify",
      headers: {
        "content-type": "application/json",
        "x-shopify-topic": "orders/create",
        "x-shopify-webhook-id": invalidHmacWebhookId,
        "x-shopify-hmac-sha256": "invalid-signature",
      },
      payload: validRawBody,
    });

    assert.equal(invalidHmacResponse.statusCode, 401);
    assert.equal(invalidHmacResponse.json().success, false);
    assert.equal(
      await app.db.event.findUnique({ where: { idempotencyKey: invalidHmacWebhookId } }),
      null
    );
    assert.equal(
      await app.db.workflowRun.count({ where: { triggerRef: invalidHmacWebhookId } }),
      0
    );

    const invalidPayloadResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/shopify",
      headers: {
        "content-type": "application/json",
        "x-shopify-topic": "orders/create",
        "x-shopify-webhook-id": invalidPayloadWebhookId,
        "x-shopify-hmac-sha256": sign(secret, invalidRawBody),
      },
      payload: invalidRawBody,
    });

    assert.equal(invalidPayloadResponse.statusCode, 400);
    assert.equal(invalidPayloadResponse.json().success, false);
    assert.equal(
      await app.db.event.findUnique({ where: { idempotencyKey: invalidPayloadWebhookId } }),
      null
    );
    assert.equal(
      await app.db.workflowRun.count({ where: { triggerRef: invalidPayloadWebhookId } }),
      0
    );

    const validResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/shopify",
      headers: {
        "content-type": "application/json",
        "x-shopify-topic": "orders/create",
        "x-shopify-webhook-id": validWebhookId,
        "x-shopify-hmac-sha256": sign(secret, validRawBody),
      },
      payload: validRawBody,
    });

    assert.equal(validResponse.statusCode, 202);
    assert.deepEqual(validResponse.json(), {
      success: true,
      data: { received: true, processing: "complete" },
    });

    const event = await app.db.event.findUnique({
      where: { idempotencyKey: validWebhookId },
    });
    assert.ok(event);
    assert.equal(event.processingStatus, "processed");

    assert.equal(
      await app.db.workflowRun.count({ where: { triggerRef: validWebhookId } }),
      1
    );

    const replayResponse = await app.inject({
      method: "POST",
      url: "/api/webhooks/shopify",
      headers: {
        "content-type": "application/json",
        "x-shopify-topic": "orders/create",
        "x-shopify-webhook-id": validWebhookId,
        "x-shopify-hmac-sha256": sign(secret, validRawBody),
      },
      payload: validRawBody,
    });

    assert.equal(replayResponse.statusCode, 200);
    assert.deepEqual(replayResponse.json(), {
      success: true,
      data: { replayed: true, processing: "skipped" },
    });

    assert.equal(
      await app.db.workflowRun.count({ where: { triggerRef: validWebhookId } }),
      1
    );
    assert.equal(
      await app.db.order.count({ where: { shopifyOrderId: String(orderId) } }),
      1
    );

    console.log(
      JSON.stringify(
        {
          invalidHmac: invalidHmacResponse.statusCode,
          invalidPayload: invalidPayloadResponse.statusCode,
          valid: validResponse.statusCode,
          replay: replayResponse.statusCode,
        },
        null,
        2
      )
    );
  } finally {
    await app.db.orderItem.deleteMany({
      where: { order: { shopifyOrderId: { in: [String(orderId), String(orderId + 1)] } } },
    });
    await app.db.order.deleteMany({
      where: { shopifyOrderId: { in: [String(orderId), String(orderId + 1)] } },
    });
    await app.db.customer.deleteMany({
      where: {
        OR: [
          { shopifyCustomerId: String(customerId) },
          { shopifyCustomerId: String(customerId + 1) },
          { email: orderEmail },
          { email: `phase4-invalid-${suffix}@example.com` },
        ],
      },
    });
    await app.db.event.deleteMany({
      where: {
        idempotencyKey: {
          in: [validWebhookId, invalidHmacWebhookId, invalidPayloadWebhookId],
        },
      },
    });
    await app.db.workflowRun.deleteMany({
      where: {
        triggerRef: {
          in: [validWebhookId, invalidHmacWebhookId, invalidPayloadWebhookId],
        },
      },
    });
    await app.close();
  }
}

void main();
