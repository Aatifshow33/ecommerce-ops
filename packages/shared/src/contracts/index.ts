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

/** Canonical low-margin threshold — products with grossMarginTarget below this value are flagged. */
export const LOW_MARGIN_THRESHOLD = 0.3;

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

// ─── Reconcile ────────────────────────────────────────────────────────────────

export const ShopifyVariantIntegritySchema = z.enum([
  "ok",
  "no_variant_row",
  "missing_shopify_variant_id",
]).nullable();
export type ShopifyVariantIntegrity = z.infer<typeof ShopifyVariantIntegritySchema>;

export const ReconcileStatusSchema = z.enum([
  "in_sync",
  "local_ahead",
  "remote_changed",
  "mismatch",
]);
export type ReconcileStatus = z.infer<typeof ReconcileStatusSchema>;

export const RecommendedActionSchema = z.enum(["none", "resync", "inspect"]);
export type RecommendedAction = z.infer<typeof RecommendedActionSchema>;

export const ReconcileFieldDiffSchema = z.object({
  field: z.string(),
  local: z.string(),
  remote: z.string(),
});
export type ReconcileFieldDiff = z.infer<typeof ReconcileFieldDiffSchema>;

export const ReconcileLocalSnapshotSchema = z.object({
  title: z.string(),
  price: z.string().nullable(),
  sku: z.string(),
  productType: z.string().nullable(),
});
export type ReconcileLocalSnapshot = z.infer<typeof ReconcileLocalSnapshotSchema>;

export const ReconcileRemoteSnapshotSchema = z.object({
  title: z.string(),
  price: z.string().nullable(),
  sku: z.string().nullable(),
  productType: z.string().nullable(),
  shopifyStatus: z.string(),
});
export type ReconcileRemoteSnapshot = z.infer<typeof ReconcileRemoteSnapshotSchema>;

/** Full shape of the reconcile response data returned by GET /api/products/:id/reconcile */
export const ReconcileResponseDataSchema = z.object({
  productId: z.string(),
  shopifyProductId: z.string(),
  status: ReconcileStatusSchema,
  recommendedAction: RecommendedActionSchema,
  shopifyDrifted: z.boolean(),
  shopifyVariantIntegrity: ShopifyVariantIntegritySchema,
  diffs: z.array(ReconcileFieldDiffSchema),
  checkedAt: z.string(),
  local: ReconcileLocalSnapshotSchema,
  remote: ReconcileRemoteSnapshotSchema,
});
export type ReconcileResponseData = z.infer<typeof ReconcileResponseDataSchema>;

// ─── Publish / Resync ─────────────────────────────────────────────────────────

/** Shape of the Shopify-ID fields returned by POST /api/products/:id/publish */
export const PublishResponseDataSchema = z.object({
  shopifyProductId: z.string(),
  shopifyVariantId: z.string().nullable(),
  /** true when a new Shopify product was created; false when an existing one was updated */
  created: z.boolean(),
});
export type PublishResponseData = z.infer<typeof PublishResponseDataSchema>;

/** Shape of the Shopify-ID fields returned by POST /api/products/:id/resync */
export const ResyncResponseDataSchema = z.object({
  shopifyProductId: z.string(),
  shopifyVariantId: z.string().nullable(),
});
export type ResyncResponseData = z.infer<typeof ResyncResponseDataSchema>;

// ─── Product Summary: Last Publish Run ────────────────────────────────────────

/**
 * Shape of the lastPublishRun sub-object in the GET /api/products list response.
 * Dates are serialised to ISO strings by JSON.stringify before reaching the web,
 * so this schema uses z.string() for date fields.
 */
export const LastPublishRunSchema = z.object({
  status: z.string(),
  completedAt: z.string().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.string(),
});
export type LastPublishRunData = z.infer<typeof LastPublishRunSchema>;

// ─── Product Summary (GET /api/products list item) ────────────────────────────

/**
 * Shape of a single item in the GET /api/products list response.
 *
 * grossMarginTarget intentionally omits min/max constraints — the API can auto-compute
 * negative values (e.g. landed cost > price); the web classifies against LOW_MARGIN_THRESHOLD.
 * Dates (updatedAt, lastSuccessfulPublishAt) are ISO strings after JSON serialization.
 * supplier is optional because the Prisma include may return null for unlinked products.
 */
export const ProductSummarySchema = z.object({
  id: z.string(),
  sku: z.string(),
  title: z.string(),
  status: z.string(),
  shopifyProductId: z.string().nullable(),
  grossMarginTarget: z.number().nullable(),
  targetPrice: z.string().nullable(),
  updatedAt: z.string(),
  lastPublishRun: LastPublishRunSchema.nullable(),
  lastSuccessfulPublishAt: z.string().nullable(),
  shopifyDrifted: z.boolean(),
  shopifyVariantIntegrity: ShopifyVariantIntegritySchema,
  supplier: z.object({ supplierName: z.string() }).nullable().optional(),
});
export type ProductSummaryData = z.infer<typeof ProductSummarySchema>;

// ─── Reconcile contract failure ───────────────────────────────────────────────

/** Stable error code emitted at both API and web boundaries when the reconcile response fails schema validation. */
export const RECONCILE_CONTRACT_ERROR_CODE = "RECONCILE_CONTRACT_VIOLATION" as const;
export type ReconcileContractErrorCode = typeof RECONCILE_CONTRACT_ERROR_CODE;

export interface ReconcileContractFailure {
  code: ReconcileContractErrorCode;
  /** Normalized issue summaries (one per Zod issue, path + message). */
  issues: string[];
}

/**
 * Normalizes a Zod parse error into a stable reconcile contract failure shape.
 * Used at the API and web boundaries so invalid-contract failures are described
 * consistently across both sides.
 */
export function summarizeReconcileContractIssues(zodError: {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>;
}): ReconcileContractFailure {
  return {
    code: RECONCILE_CONTRACT_ERROR_CODE,
    issues: zodError.issues.map((issue) =>
      issue.path.length > 0
        ? `${issue.path.map(String).join(".")}: ${issue.message}`
        : `(root): ${issue.message}`
    ),
  };
}
