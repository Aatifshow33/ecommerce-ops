import { z } from "zod";
import { WorkflowStatus, TriggerType } from "../enums.js";

export const WorkflowRunSchema = z.object({
  id: z.string().uuid(),
  workflowName: z.string().min(1),
  triggerType: z.enum(Object.values(TriggerType) as [string, ...string[]]),
  triggerRef: z.string().nullable(),
  status: z.enum(Object.values(WorkflowStatus) as [string, ...string[]]),
  startedAt: z.coerce.date().nullable(),
  completedAt: z.coerce.date().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.coerce.date(),
});

export type WorkflowRun = z.infer<typeof WorkflowRunSchema>;
