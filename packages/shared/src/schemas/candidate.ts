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

export const CreateProductCandidateSchema = z.object({
  // Required fields
  source: z.string().min(1),
  normalizedName: z.string().min(1),
  productFamily: z.string().min(1),
  // Optional / nullable fields — omittable from request body
  sourceUrl: z.string().url().nullable().optional(),
  discoveredAt: z.coerce.date().optional(),
  problemStatement: z.string().nullable().optional(),
  targetAudience: z.string().nullable().optional(),
  estimatedPriceBand: z.string().nullable().optional(),
  estimatedMarginBand: z.string().nullable().optional(),
  shippingRisk: z.enum(Object.values(ShippingRisk) as [string, ...string[]]).nullable().optional(),
  policyRisk: z.enum(Object.values(PolicyRisk) as [string, ...string[]]).nullable().optional(),
  saturationScore: z.number().min(0).max(10).nullable().optional(),
  demandScore: z.number().min(0).max(10).nullable().optional(),
  visualDemoScore: z.number().min(0).max(10).nullable().optional(),
  overallScore: z.number().min(0).max(10).nullable().optional(),
  status: z.enum(Object.values(ProductCandidateStatus) as [string, ...string[]]).optional(),
  notes: z.string().nullable().optional(),
});

export const UpdateProductCandidateSchema = CreateProductCandidateSchema.partial();

export type ProductCandidate = z.infer<typeof ProductCandidateSchema>;
export type CreateProductCandidate = z.infer<typeof CreateProductCandidateSchema>;
export type UpdateProductCandidate = z.infer<typeof UpdateProductCandidateSchema>;
