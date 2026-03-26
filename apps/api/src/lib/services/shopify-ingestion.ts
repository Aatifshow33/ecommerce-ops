/**
 * Shopify webhook ingestion services — Phase 4.
 *
 * Upserts customers and creates/updates orders from Shopify webhook payloads.
 * Connects orders to customers, creates order items, computes provisional
 * economics, and writes audit logs for every mutation.
 *
 * These functions are pure service logic — no HTTP concerns.
 * Called from the webhook route handler after signature verification.
 */

import type { PrismaClient, Customer, Order } from "@prisma/client";
import { Prisma } from "@prisma/client";
import type { FinancialStatus, FulfillmentStatus } from "@ecommerce-ops/shared";
import { writeAudit } from "../utils/audit.js";
import {
  safeDecimal,
  computeLineMargin,
  sumLandedCosts,
  computeOrderMargin,
} from "./economics.js";

// ── Shopify payload shapes ────────────────────────────────────────────────────
// Typed here (not in shared) as these are inbound integration shapes, not
// domain contracts.  Zod validation in the route layer ensures conformance.

export interface ShopifyCustomerPayload {
  id: number;
  email?: string | null;
  phone?: string | null;
  accepts_marketing?: boolean;
}

export interface ShopifyLineItemPayload {
  id: number;
  product_id?: number | null;
  variant_id?: number | null;
  title: string;
  quantity: number;
  price: string;
  sku?: string | null;
}

export interface ShopifyOrderPayload {
  id: number;
  order_number: number;
  email?: string | null;
  customer?: ShopifyCustomerPayload | null;
  line_items: ShopifyLineItemPayload[];
  subtotal_price: string;
  total_price: string;
  total_discounts?: string;
  total_tax?: string;
  financial_status?: string | null;
  fulfillment_status?: string | null;
  currency?: string;
  created_at: string;
}

// ── Status mapping ────────────────────────────────────────────────────────────

export function mapFinancialStatus(s: string | null | undefined): FinancialStatus {
  const map: Record<string, FinancialStatus> = {
    pending: "pending",
    authorized: "authorized",
    partially_paid: "partially_paid",
    paid: "paid",
    partially_refunded: "partially_paid",
    refunded: "refunded",
    voided: "voided",
  };
  return (s != null && s in map ? map[s] : null) ?? "pending";
}

export function mapFulfillmentStatus(
  s: string | null | undefined
): FulfillmentStatus {
  if (!s) return "unfulfilled";
  const map: Record<string, FulfillmentStatus> = {
    fulfilled: "fulfilled",
    partial: "partially_fulfilled",
    restocked: "cancelled",
  };
  return map[s] ?? "unfulfilled";
}

// ── Customer upsert ───────────────────────────────────────────────────────────

/**
 * Upsert a Customer from a Shopify customer object.
 *
 * Matches on shopifyCustomerId. On first encounter, creates the record.
 * On subsequent calls, patches mutable fields (email, phone, consent).
 * Writes an audit log for every mutation.
 */
export async function upsertCustomerFromWebhook(
  db: PrismaClient,
  payload: ShopifyCustomerPayload
): Promise<Customer> {
  if (!payload.email) {
    throw new Error(
      `Shopify customer ${payload.id} has no email — cannot upsert`
    );
  }

  const shopifyCustomerId = String(payload.id);

  const existing = await db.customer.findFirst({
    where: { shopifyCustomerId },
  });

  if (existing) {
    const updated = await db.customer.update({
      where: { id: existing.id },
      data: {
        email: payload.email,
        phone: payload.phone ?? null,
        emailConsent: payload.accepts_marketing ?? existing.emailConsent,
      },
    });

    await writeAudit({
      db,
      entityType: "customer",
      entityId: updated.id,
      action: "update",
      actorType: "automation",
      actorRef: "shopify-webhook",
      before: { email: existing.email, phone: existing.phone },
      after: { email: updated.email, phone: updated.phone },
    });

    return updated;
  }

  const created = await db.customer.create({
    data: {
      shopifyCustomerId,
      email: payload.email,
      phone: payload.phone ?? null,
      emailConsent: payload.accepts_marketing ?? false,
      sourceChannel: "shopify",
    },
  });

  await writeAudit({
    db,
    entityType: "customer",
    entityId: created.id,
    action: "create",
    actorType: "automation",
    actorRef: "shopify-webhook",
    after: { email: created.email, shopifyCustomerId },
  });

  return created;
}

// ── Order ingestion ───────────────────────────────────────────────────────────

/**
 * Create or update an Order from a Shopify order payload.
 *
 * On first encounter (new shopifyOrderId):
 *   - Creates the Order record
 *   - Ingests all line items, resolving internal product/variant IDs
 *   - Computes provisional economics (landed cost, fulfillment cost, net margin)
 *   - Updates customer lifetime stats (totalOrders, ltv, firstOrderAt)
 *
 * On subsequent calls (existing shopifyOrderId):
 *   - Updates mutable status + financial fields only
 *
 * Writes audit logs for all mutations.
 */
export async function ingestOrderFromWebhook(
  db: PrismaClient,
  customer: Customer,
  payload: ShopifyOrderPayload
): Promise<Order> {
  const shopifyOrderId = String(payload.id);
  const subtotal = safeDecimal(payload.subtotal_price);
  const discounts = safeDecimal(payload.total_discounts ?? "0");
  const tax = safeDecimal(payload.total_tax ?? "0");
  const total = safeDecimal(payload.total_price);
  const currency = payload.currency ?? "USD";
  const financialStatus = mapFinancialStatus(payload.financial_status);
  const fulfillmentStatus = mapFulfillmentStatus(payload.fulfillment_status);
  const placedAt = new Date(payload.created_at);

  // ── Existing order — update status fields only ──────────────────────────
  const existingOrder = await db.order.findUnique({ where: { shopifyOrderId } });

  if (existingOrder) {
    const updated = await db.order.update({
      where: { shopifyOrderId },
      data: { financialStatus, fulfillmentStatus, subtotal, discounts, tax, total },
    });

    await writeAudit({
      db,
      entityType: "order",
      entityId: updated.id,
      action: "update",
      actorType: "automation",
      actorRef: "shopify-webhook",
      before: {
        financialStatus: existingOrder.financialStatus,
        fulfillmentStatus: existingOrder.fulfillmentStatus,
      },
      after: { financialStatus, fulfillmentStatus },
    });

    return updated;
  }

  // ── New order — create, ingest items, compute economics ─────────────────
  const order = await db.order.create({
    data: {
      shopifyOrderId,
      customerId: customer.id,
      orderNumber: String(payload.order_number),
      currency,
      subtotal,
      discounts,
      tax,
      total,
      financialStatus,
      fulfillmentStatus,
      placedAt,
    },
  });

  await writeAudit({
    db,
    entityType: "order",
    entityId: order.id,
    action: "create",
    actorType: "automation",
    actorRef: "shopify-webhook",
    after: {
      shopifyOrderId,
      orderNumber: order.orderNumber,
      total: total.toString(),
      customerId: customer.id,
    },
  });

  // Ingest line items; collect cost data for order-level economics
  const lineEconomics = await ingestLineItems(db, order.id, payload.line_items);

  // Compute provisional order-level economics
  const landedCostTotal = sumLandedCosts(lineEconomics);
  const { fulfillmentCostTotal, netMargin } = computeOrderMargin({
    subtotal,
    discounts,
    landedCostTotal,
  });

  const finalOrder = await db.order.update({
    where: { id: order.id },
    data: { landedCostTotal, fulfillmentCostTotal, netMargin },
  });

  // Update customer lifetime value stats
  await db.customer.update({
    where: { id: customer.id },
    data: {
      totalOrders: { increment: 1 },
      ltv: { increment: total },
      firstOrderAt: customer.firstOrderAt ?? placedAt,
    },
  });

  return finalOrder;
}

// ── Line item ingestion ───────────────────────────────────────────────────────

interface LineEconomics {
  quantity: number;
  unitCost: Prisma.Decimal | null;
}

async function ingestLineItems(
  db: PrismaClient,
  orderId: string,
  lineItems: ShopifyLineItemPayload[]
): Promise<LineEconomics[]> {
  const results: LineEconomics[] = [];

  for (const item of lineItems) {
    const salePrice = safeDecimal(item.price);
    let productId: string | null = null;
    let variantId: string | null = null;
    let unitCost: Prisma.Decimal | null = null;

    // Resolve internal product/variant by Shopify variant ID
    if (item.variant_id) {
      const variant = await db.productVariant.findFirst({
        where: { shopifyVariantId: String(item.variant_id) },
        include: { product: { select: { id: true, landedCost: true } } },
      });

      if (variant) {
        variantId = variant.id;
        productId = variant.productId;
        // Prefer variant-level cost; fall back to product landed cost
        unitCost = variant.cost ?? variant.product.landedCost ?? null;
      }
    }

    const lineMargin = computeLineMargin({
      salePrice,
      unitCost,
      quantity: item.quantity,
    });

    await db.orderItem.create({
      data: {
        orderId,
        productId,
        variantId,
        quantity: item.quantity,
        salePrice,
        unitCost,
        lineMargin,
      },
    });

    results.push({ quantity: item.quantity, unitCost });
  }

  return results;
}
