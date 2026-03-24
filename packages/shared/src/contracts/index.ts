import { z } from "zod";

// ─── Pagination ───────────────────────────────────────────────────────────────

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
}

// ─── Common response envelope ─────────────────────────────────────────────────

export interface OkResponse<T = undefined> {
  success: true;
  data: T;
}

export interface ErrorResponse {
  success: false;
  error: string;
  details?: unknown;
}

export type ApiResponse<T = undefined> = OkResponse<T> | ErrorResponse;

// ─── Candidates ───────────────────────────────────────────────────────────────

export const CandidateFilterSchema = z.object({
  status: z.string().optional(),
  productFamily: z.string().optional(),
  minScore: z.coerce.number().optional(),
});

export type CandidateFilter = z.infer<typeof CandidateFilterSchema>;

// ─── Suppliers ────────────────────────────────────────────────────────────────

export const SupplierFilterSchema = z.object({
  productFamily: z.string().optional(),
  country: z.string().optional(),
  verificationStatus: z.string().optional(),
});

export type SupplierFilter = z.infer<typeof SupplierFilterSchema>;

// ─── Products ─────────────────────────────────────────────────────────────────

export const ProductFilterSchema = z.object({
  status: z.string().optional(),
  category: z.string().optional(),
  supplierId: z.string().uuid().optional(),
  /** When true, return only products where grossMarginTarget is null or below threshold */
  lowMarginOnly: z.coerce.boolean().optional(),
});

export type ProductFilter = z.infer<typeof ProductFilterSchema>;

// ─── Orders ───────────────────────────────────────────────────────────────────

export const OrderFilterSchema = z.object({
  customerId: z.string().uuid().optional(),
  fulfillmentStatus: z.string().optional(),
  financialStatus: z.string().optional(),
  riskStatus: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type OrderFilter = z.infer<typeof OrderFilterSchema>;

// ─── Tickets ──────────────────────────────────────────────────────────────────

export const TicketFilterSchema = z.object({
  customerId: z.string().uuid().optional(),
  issueType: z.string().optional(),
  resolvedOnly: z.coerce.boolean().optional(),
});

export type TicketFilter = z.infer<typeof TicketFilterSchema>;

// ─── Workflow runs ────────────────────────────────────────────────────────────

export const WorkflowRunFilterSchema = z.object({
  workflowName: z.string().optional(),
  status: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type WorkflowRunFilter = z.infer<typeof WorkflowRunFilterSchema>;

// ─── Audit logs ───────────────────────────────────────────────────────────────

export const AuditLogFilterSchema = z.object({
  entityType: z.string().optional(),
  entityId: z.string().optional(),
  action: z.string().optional(),
});

export type AuditLogFilter = z.infer<typeof AuditLogFilterSchema>;

// ─── Approvals ────────────────────────────────────────────────────────────────

export const ApprovalDecisionSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  decisionNotes: z.string().optional(),
});

export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;
