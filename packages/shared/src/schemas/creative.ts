import { z } from "zod";
import { CreativeFormat, CreativeAngle, CreativeStatus } from "../enums.js";

export const CreativeAssetSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  angle: z.enum(Object.values(CreativeAngle) as [string, ...string[]]).nullable(),
  hook: z.string().nullable(),
  format: z.enum(Object.values(CreativeFormat) as [string, ...string[]]),
  primaryClaim: z.string().nullable(),
  status: z.enum(Object.values(CreativeStatus) as [string, ...string[]]),
  sourceFileUrl: z.string().url().nullable(),
  ctr: z.number().min(0).nullable(),
  cvr: z.number().min(0).nullable(),
  cpa: z.number().nonnegative().nullable(),
  roas: z.number().nonnegative().nullable(),
  thumbstopRate: z.number().min(0).max(1).nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateCreativeAssetSchema = z.object({
  // Required
  productId: z.string().uuid(),
  format: z.enum(Object.values(CreativeFormat) as [string, ...string[]]),
  // Optional / nullable
  angle: z.enum(Object.values(CreativeAngle) as [string, ...string[]]).nullable().optional(),
  hook: z.string().nullable().optional(),
  primaryClaim: z.string().nullable().optional(),
  status: z.enum(Object.values(CreativeStatus) as [string, ...string[]]).optional(),
  sourceFileUrl: z.string().url().nullable().optional(),
  ctr: z.number().min(0).nullable().optional(),
  cvr: z.number().min(0).nullable().optional(),
  cpa: z.number().nonnegative().nullable().optional(),
  roas: z.number().nonnegative().nullable().optional(),
  thumbstopRate: z.number().min(0).max(1).nullable().optional(),
});

export const UpdateCreativeAssetSchema = CreateCreativeAssetSchema.partial();

export type CreativeAsset = z.infer<typeof CreativeAssetSchema>;
export type CreateCreativeAsset = z.infer<typeof CreateCreativeAssetSchema>;
export type UpdateCreativeAsset = z.infer<typeof UpdateCreativeAssetSchema>;
