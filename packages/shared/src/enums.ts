// ─── Product Candidate ────────────────────────────────────────────────────────

export const ProductCandidateStatus = {
  DISCOVERED: "discovered",
  SCORING: "scoring",
  APPROVED: "approved",
  REJECTED: "rejected",
  ARCHIVED: "archived",
} as const;
export type ProductCandidateStatus =
  (typeof ProductCandidateStatus)[keyof typeof ProductCandidateStatus];

export const ShippingRisk = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
} as const;
export type ShippingRisk = (typeof ShippingRisk)[keyof typeof ShippingRisk];

export const PolicyRisk = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
} as const;
export type PolicyRisk = (typeof PolicyRisk)[keyof typeof PolicyRisk];

// ─── Supplier ─────────────────────────────────────────────────────────────────

export const SampleStatus = {
  NOT_REQUESTED: "not_requested",
  REQUESTED: "requested",
  RECEIVED: "received",
  REJECTED: "rejected",
} as const;
export type SampleStatus = (typeof SampleStatus)[keyof typeof SampleStatus];

export const VerificationStatus = {
  UNVERIFIED: "unverified",
  VERIFIED: "verified",
  REJECTED: "rejected",
} as const;
export type VerificationStatus =
  (typeof VerificationStatus)[keyof typeof VerificationStatus];

// ─── Product ──────────────────────────────────────────────────────────────────

export const ProductStatus = {
  DRAFT: "draft",
  ACTIVE: "active",
  ARCHIVED: "archived",
  DISCONTINUED: "discontinued",
} as const;
export type ProductStatus = (typeof ProductStatus)[keyof typeof ProductStatus];

export const ReturnRisk = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
} as const;
export type ReturnRisk = (typeof ReturnRisk)[keyof typeof ReturnRisk];

// ─── Product Variant ──────────────────────────────────────────────────────────

export const InventoryPolicy = {
  DENY: "deny",
  CONTINUE: "continue",
} as const;
export type InventoryPolicy =
  (typeof InventoryPolicy)[keyof typeof InventoryPolicy];

// ─── Creative Asset ───────────────────────────────────────────────────────────

export const CreativeFormat = {
  VIDEO: "video",
  IMAGE: "image",
  CAROUSEL: "carousel",
  UGC: "ugc",
} as const;
export type CreativeFormat = (typeof CreativeFormat)[keyof typeof CreativeFormat];

export const CreativeAngle = {
  PROBLEM_AWARE: "problem_aware",
  SOLUTION_AWARE: "solution_aware",
  SOCIAL_PROOF: "social_proof",
  DEMONSTRATION: "demonstration",
  LIFESTYLE: "lifestyle",
} as const;
export type CreativeAngle = (typeof CreativeAngle)[keyof typeof CreativeAngle];

export const CreativeStatus = {
  DRAFT: "draft",
  REVIEW: "review",
  APPROVED: "approved",
  LIVE: "live",
  PAUSED: "paused",
  ARCHIVED: "archived",
} as const;
export type CreativeStatus = (typeof CreativeStatus)[keyof typeof CreativeStatus];

// ─── Order ────────────────────────────────────────────────────────────────────

export const FulfillmentStatus = {
  UNFULFILLED: "unfulfilled",
  PARTIALLY_FULFILLED: "partially_fulfilled",
  FULFILLED: "fulfilled",
  CANCELLED: "cancelled",
} as const;
export type FulfillmentStatus =
  (typeof FulfillmentStatus)[keyof typeof FulfillmentStatus];

export const FinancialStatus = {
  PENDING: "pending",
  AUTHORIZED: "authorized",
  PAID: "paid",
  PARTIALLY_PAID: "partially_paid",
  REFUNDED: "refunded",
  VOIDED: "voided",
} as const;
export type FinancialStatus =
  (typeof FinancialStatus)[keyof typeof FinancialStatus];

export const RiskStatus = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  FLAGGED: "flagged",
} as const;
export type RiskStatus = (typeof RiskStatus)[keyof typeof RiskStatus];

// ─── Ticket ───────────────────────────────────────────────────────────────────

export const TicketSource = {
  EMAIL: "email",
  CHAT: "chat",
  PHONE: "phone",
  SOCIAL: "social",
} as const;
export type TicketSource = (typeof TicketSource)[keyof typeof TicketSource];

export const TicketIssueType = {
  SHIPPING_DELAY: "shipping_delay",
  DAMAGED: "damaged",
  WRONG_ITEM: "wrong_item",
  REFUND_REQUEST: "refund_request",
  GENERAL: "general",
} as const;
export type TicketIssueType =
  (typeof TicketIssueType)[keyof typeof TicketIssueType];

export const Sentiment = {
  POSITIVE: "positive",
  NEUTRAL: "neutral",
  NEGATIVE: "negative",
} as const;
export type Sentiment = (typeof Sentiment)[keyof typeof Sentiment];

// ─── Workflow Run ─────────────────────────────────────────────────────────────

export const WorkflowStatus = {
  RUNNING: "running",
  COMPLETED: "completed",
  FAILED: "failed",
  CANCELLED: "cancelled",
} as const;
export type WorkflowStatus = (typeof WorkflowStatus)[keyof typeof WorkflowStatus];

export const TriggerType = {
  MANUAL: "manual",
  SCHEDULED: "scheduled",
  EVENT: "event",
  WEBHOOK: "webhook",
} as const;
export type TriggerType = (typeof TriggerType)[keyof typeof TriggerType];

// ─── Approval ─────────────────────────────────────────────────────────────────

export const ApprovalEntityType = {
  PRODUCT_CANDIDATE: "product_candidate",
  PRODUCT: "product",
  CREATIVE_ASSET: "creative_asset",
  SUPPLIER: "supplier",
  ORDER: "order",
} as const;
export type ApprovalEntityType =
  (typeof ApprovalEntityType)[keyof typeof ApprovalEntityType];

export const ApprovalStatus = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  SKIPPED: "skipped",
} as const;
export type ApprovalStatus =
  (typeof ApprovalStatus)[keyof typeof ApprovalStatus];

export const ApprovalStage = {
  SCORING_REVIEW: "scoring_review",
  SUPPLIER_REVIEW: "supplier_review",
  CREATIVE_REVIEW: "creative_review",
  LAUNCH_REVIEW: "launch_review",
} as const;
export type ApprovalStage =
  (typeof ApprovalStage)[keyof typeof ApprovalStage];

// ─── Event ────────────────────────────────────────────────────────────────────

export const EventProcessingStatus = {
  RECEIVED: "received",
  PROCESSING: "processing",
  PROCESSED: "processed",
  FAILED: "failed",
  SKIPPED: "skipped",
} as const;
export type EventProcessingStatus =
  (typeof EventProcessingStatus)[keyof typeof EventProcessingStatus];

// ─── Audit Log ────────────────────────────────────────────────────────────────

export const AuditActorType = {
  USER: "user",
  SYSTEM: "system",
  AUTOMATION: "automation",
} as const;
export type AuditActorType =
  (typeof AuditActorType)[keyof typeof AuditActorType];

export const AuditAction = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  APPROVE: "approve",
  REJECT: "reject",
  TRIGGER: "trigger",
} as const;
export type AuditAction = (typeof AuditAction)[keyof typeof AuditAction];
