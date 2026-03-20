import { z } from "zod";
import { ProductStatus, ReturnRisk, InventoryPolicy } from "../enums.js";

export const ProductSchema = z.object({
  id: z.string().uuid(),
  candidateId: z.string().uuid().nullable(),
  supplierId: z.string().uuid().nullable(),
  shopifyProductId: z.string().nullable(),
  sku: z.string().min(1),
  title: z.string().min(1),
  offerName: z.string().nullable(),
  category: z.string().nullable(),
  weightGrams: z.number().int().nonnegative().nullable(),
  landedCost: z.number().nonnegative().nullable(),
  targetPrice: z.number().nonnegative().nullable(),
  compareAtPrice: z.number().nonnegative().nullable(),
  grossMarginTarget: z.number().min(0).max(1).nullable(),
  returnRisk: z.enum(Object.values(ReturnRisk) as [string, ...string[]]).nullable(),
  status: z.enum(Object.values(ProductStatus) as [string, ...string[]]),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateProductSchema = z.object({
  // Required fields
  sku: z.string().min(1),
  title: z.string().min(1),
  // Optional / nullable fields — omittable from request body
  candidateId: z.string().uuid().nullable().optional(),
  supplierId: z.string().uuid().nullable().optional(),
  shopifyProductId: z.string().nullable().optional(),
  offerName: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  weightGrams: z.number().int().nonnegative().nullable().optional(),
  landedCost: z.number().nonnegative().nullable().optional(),
  targetPrice: z.number().nonnegative().nullable().optional(),
  compareAtPrice: z.number().nonnegative().nullable().optional(),
  grossMarginTarget: z.number().min(0).max(1).nullable().optional(),
  returnRisk: z.enum(Object.values(ReturnRisk) as [string, ...string[]]).nullable().optional(),
  status: z.enum(Object.values(ProductStatus) as [string, ...string[]]).optional(),
});

export const UpdateProductSchema = CreateProductSchema.partial();

export const ProductVariantSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  shopifyVariantId: z.string().nullable(),
  sku: z.string().min(1),
  option1: z.string().nullable(),
  option2: z.string().nullable(),
  option3: z.string().nullable(),
  cost: z.number().nonnegative().nullable(),
  price: z.number().nonnegative(),
  inventoryPolicy: z.enum(Object.values(InventoryPolicy) as [string, ...string[]]),
  barcode: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateProductVariantSchema = ProductVariantSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  inventoryPolicy: z.enum(Object.values(InventoryPolicy) as [string, ...string[]]).optional(),
});

export type Product = z.infer<typeof ProductSchema>;
export type CreateProduct = z.infer<typeof CreateProductSchema>;
export type UpdateProduct = z.infer<typeof UpdateProductSchema>;
export type ProductVariant = z.infer<typeof ProductVariantSchema>;
export type CreateProductVariant = z.infer<typeof CreateProductVariantSchema>;
