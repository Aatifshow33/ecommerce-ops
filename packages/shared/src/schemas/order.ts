import { z } from "zod";
import { FulfillmentStatus, FinancialStatus, RiskStatus } from "../enums.js";

export const OrderSchema = z.object({
  id: z.string().uuid(),
  shopifyOrderId: z.string().nullable(),
  customerId: z.string().uuid(),
  orderNumber: z.string(),
  currency: z.string().length(3),
  subtotal: z.number().nonnegative(),
  discounts: z.number().nonnegative(),
  shippingRevenue: z.number().nonnegative(),
  tax: z.number().nonnegative(),
  total: z.number().nonnegative(),
  landedCostTotal: z.number().nonnegative().nullable(),
  fulfillmentCostTotal: z.number().nonnegative().nullable(),
  adCostAllocated: z.number().nonnegative().nullable(),
  netMargin: z.number().nullable(),
  riskStatus: z.enum(Object.values(RiskStatus) as [string, ...string[]]),
  fulfillmentStatus: z.enum(Object.values(FulfillmentStatus) as [string, ...string[]]),
  financialStatus: z.enum(Object.values(FinancialStatus) as [string, ...string[]]),
  placedAt: z.coerce.date(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const OrderItemSchema = z.object({
  id: z.string().uuid(),
  orderId: z.string().uuid(),
  productId: z.string().uuid().nullable(),
  variantId: z.string().uuid().nullable(),
  quantity: z.number().int().positive(),
  salePrice: z.number().nonnegative(),
  unitCost: z.number().nonnegative().nullable(),
  lineMargin: z.number().nullable(),
  createdAt: z.coerce.date(),
});

/**
 * Operator-mutable order fields only.
 * financialStatus is payment-processor driven — excluded intentionally.
 */
export const UpdateOrderSchema = z.object({
  fulfillmentStatus: z
    .enum(Object.values(FulfillmentStatus) as [string, ...string[]])
    .optional(),
  riskStatus: z
    .enum(Object.values(RiskStatus) as [string, ...string[]])
    .optional(),
});

export type Order = z.infer<typeof OrderSchema>;
export type OrderItem = z.infer<typeof OrderItemSchema>;
export type UpdateOrder = z.infer<typeof UpdateOrderSchema>;
