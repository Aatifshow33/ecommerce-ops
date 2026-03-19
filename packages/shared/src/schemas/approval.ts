import { z } from "zod";
import { ApprovalEntityType, ApprovalStatus, ApprovalStage } from "../enums.js";

export const ApprovalSchema = z.object({
  id: z.string().uuid(),
  entityType: z.enum(Object.values(ApprovalEntityType) as [string, ...string[]]),
  entityId: z.string().uuid(),
  approvalStage: z.enum(Object.values(ApprovalStage) as [string, ...string[]]),
  status: z.enum(Object.values(ApprovalStatus) as [string, ...string[]]),
  decidedBy: z.string().nullable(),
  decisionNotes: z.string().nullable(),
  createdAt: z.coerce.date(),
  decidedAt: z.coerce.date().nullable(),
});

export type Approval = z.infer<typeof ApprovalSchema>;
