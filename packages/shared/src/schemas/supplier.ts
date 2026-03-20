import { z } from "zod";
import { SampleStatus, VerificationStatus } from "../enums.js";

export const SupplierSchema = z.object({
  id: z.string().uuid(),
  productFamily: z.string().min(1),
  supplierName: z.string().min(1),
  country: z.string().min(1),
  contactName: z.string().nullable(),
  contactEmail: z.string().email().nullable(),
  moq: z.number().int().positive().nullable(),
  unitCost: z.number().nonnegative().nullable(),
  packagingCost: z.number().nonnegative().nullable(),
  shippingCostEstimate: z.number().nonnegative().nullable(),
  leadTimeDays: z.number().int().positive().nullable(),
  defectRateEstimate: z.number().min(0).max(1).nullable(),
  sampleStatus: z.enum(Object.values(SampleStatus) as [string, ...string[]]),
  verificationStatus: z.enum(Object.values(VerificationStatus) as [string, ...string[]]),
  paymentTerms: z.string().nullable(),
  incoterms: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateSupplierSchema = z.object({
  // Required fields
  productFamily: z.string().min(1),
  supplierName: z.string().min(1),
  country: z.string().min(1),
  // Optional / nullable fields — omittable from request body
  contactName: z.string().nullable().optional(),
  contactEmail: z.string().email().nullable().optional(),
  moq: z.number().int().positive().nullable().optional(),
  unitCost: z.number().nonnegative().nullable().optional(),
  packagingCost: z.number().nonnegative().nullable().optional(),
  shippingCostEstimate: z.number().nonnegative().nullable().optional(),
  leadTimeDays: z.number().int().positive().nullable().optional(),
  defectRateEstimate: z.number().min(0).max(1).nullable().optional(),
  sampleStatus: z.enum(Object.values(SampleStatus) as [string, ...string[]]).optional(),
  verificationStatus: z.enum(Object.values(VerificationStatus) as [string, ...string[]]).optional(),
  paymentTerms: z.string().nullable().optional(),
  incoterms: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const UpdateSupplierSchema = CreateSupplierSchema.partial();

export type Supplier = z.infer<typeof SupplierSchema>;
export type CreateSupplier = z.infer<typeof CreateSupplierSchema>;
export type UpdateSupplier = z.infer<typeof UpdateSupplierSchema>;
