import { z } from "zod";
import {
  ProductCandidateStatus,
  ShippingRisk,
  PolicyRisk,
} from "../enums.js";

export const ProductCandidateSchema = z.object({
  id: z.string().uuid(),
  source: z.string().min(1),
  sourceUrl: z.string().url().nullable(),
  discoveredAt: z.coerce.date(),
  normalizedName: z.string().min(1),
  productFamily: z.string().min(1),
  problemStatement: z.string().nullable(),
  targetAudience: z.string().nullable(),
  estimatedPriceBand: z.string().nullable(),
  estimatedMarginBand: z.string().nullable(),
  shippingRisk: z.enum(Object.values(ShippingRisk) as [string, ...string[]]).nullable(),
  policyRisk: z.enum(Object.values(PolicyRisk) as [string, ...string[]]).nullable(),
  saturationScore: z.number().min(0).max(10).nullable(),
  demandScore: z.number().min(0).max(10).nullable(),
  visualDemoScore: z.number().min(0).max(10).nullable(),
  overallScore: z.number().min(0).max(10).nullable(),
  status: z.enum(Object.values(ProductCandidateStatus) as [string, ...string[]]),
  notes: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateProductCandidateSchema = ProductCandidateSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  discoveredAt: z.coerce.date().optional(),
  status: z.enum(Object.values(ProductCandidateStatus) as [string, ...string[]]).optional(),
});

export const UpdateProductCandidateSchema = CreateProductCandidateSchema.partial();

export type ProductCandidate = z.infer<typeof ProductCandidateSchema>;
export type CreateProductCandidate = z.infer<typeof CreateProductCandidateSchema>;
export type UpdateProductCandidate = z.infer<typeof UpdateProductCandidateSchema>;
