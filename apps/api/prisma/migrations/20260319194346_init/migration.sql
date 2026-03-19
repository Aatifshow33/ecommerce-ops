-- CreateEnum
CREATE TYPE "ProductCandidateStatus" AS ENUM ('discovered', 'scoring', 'approved', 'rejected', 'archived');

-- CreateEnum
CREATE TYPE "ShippingRisk" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "PolicyRisk" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "SampleStatus" AS ENUM ('not_requested', 'requested', 'received', 'rejected');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('unverified', 'verified', 'rejected');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('draft', 'active', 'archived', 'discontinued');

-- CreateEnum
CREATE TYPE "ReturnRisk" AS ENUM ('low', 'medium', 'high');

-- CreateEnum
CREATE TYPE "InventoryPolicy" AS ENUM ('deny', 'continue');

-- CreateEnum
CREATE TYPE "CreativeFormat" AS ENUM ('video', 'image', 'carousel', 'ugc');

-- CreateEnum
CREATE TYPE "CreativeAngle" AS ENUM ('problem_aware', 'solution_aware', 'social_proof', 'demonstration', 'lifestyle');

-- CreateEnum
CREATE TYPE "CreativeStatus" AS ENUM ('draft', 'review', 'approved', 'live', 'paused', 'archived');

-- CreateEnum
CREATE TYPE "FulfillmentStatus" AS ENUM ('unfulfilled', 'partially_fulfilled', 'fulfilled', 'cancelled');

-- CreateEnum
CREATE TYPE "FinancialStatus" AS ENUM ('pending', 'authorized', 'paid', 'partially_paid', 'refunded', 'voided');

-- CreateEnum
CREATE TYPE "RiskStatus" AS ENUM ('low', 'medium', 'high', 'flagged');

-- CreateEnum
CREATE TYPE "TicketSource" AS ENUM ('email', 'chat', 'phone', 'social');

-- CreateEnum
CREATE TYPE "TicketIssueType" AS ENUM ('shipping_delay', 'damaged', 'wrong_item', 'refund_request', 'general');

-- CreateEnum
CREATE TYPE "Sentiment" AS ENUM ('positive', 'neutral', 'negative');

-- CreateEnum
CREATE TYPE "WorkflowStatus" AS ENUM ('running', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "TriggerType" AS ENUM ('manual', 'scheduled', 'event', 'webhook');

-- CreateEnum
CREATE TYPE "ApprovalEntityType" AS ENUM ('product_candidate', 'product', 'creative_asset', 'supplier', 'order');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected', 'skipped');

-- CreateEnum
CREATE TYPE "ApprovalStage" AS ENUM ('scoring_review', 'supplier_review', 'creative_review', 'launch_review');

-- CreateEnum
CREATE TYPE "EventProcessingStatus" AS ENUM ('received', 'processing', 'processed', 'failed', 'skipped');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('user', 'system', 'automation');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('create', 'update', 'delete', 'approve', 'reject', 'trigger');

-- CreateTable
CREATE TABLE "product_candidates" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "source_url" TEXT,
    "discovered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "normalized_name" TEXT NOT NULL,
    "product_family" TEXT NOT NULL,
    "problem_statement" TEXT,
    "target_audience" TEXT,
    "estimated_price_band" TEXT,
    "estimated_margin_band" TEXT,
    "shipping_risk" "ShippingRisk",
    "policy_risk" "PolicyRisk",
    "saturation_score" DOUBLE PRECISION,
    "demand_score" DOUBLE PRECISION,
    "visual_demo_score" DOUBLE PRECISION,
    "overall_score" DOUBLE PRECISION,
    "status" "ProductCandidateStatus" NOT NULL DEFAULT 'discovered',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "product_family" TEXT NOT NULL,
    "supplier_name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "contact_name" TEXT,
    "contact_email" TEXT,
    "moq" INTEGER,
    "unit_cost" DECIMAL(12,4),
    "packaging_cost" DECIMAL(12,4),
    "shipping_cost_estimate" DECIMAL(12,4),
    "lead_time_days" INTEGER,
    "defect_rate_estimate" DOUBLE PRECISION,
    "sample_status" "SampleStatus" NOT NULL DEFAULT 'not_requested',
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'unverified',
    "payment_terms" TEXT,
    "incoterms" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "candidate_id" TEXT,
    "supplier_id" TEXT,
    "shopify_product_id" TEXT,
    "sku" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "offer_name" TEXT,
    "category" TEXT,
    "weight_grams" INTEGER,
    "landed_cost" DECIMAL(12,4),
    "target_price" DECIMAL(12,4),
    "compare_at_price" DECIMAL(12,4),
    "gross_margin_target" DOUBLE PRECISION,
    "return_risk" "ReturnRisk",
    "status" "ProductStatus" NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variants" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "shopify_variant_id" TEXT,
    "sku" TEXT NOT NULL,
    "option_1" TEXT,
    "option_2" TEXT,
    "option_3" TEXT,
    "cost" DECIMAL(12,4),
    "price" DECIMAL(12,4) NOT NULL,
    "inventory_policy" "InventoryPolicy" NOT NULL DEFAULT 'deny',
    "barcode" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "creative_assets" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "angle" "CreativeAngle",
    "hook" TEXT,
    "format" "CreativeFormat" NOT NULL,
    "primary_claim" TEXT,
    "status" "CreativeStatus" NOT NULL DEFAULT 'draft',
    "source_file_url" TEXT,
    "ctr" DOUBLE PRECISION,
    "cvr" DOUBLE PRECISION,
    "cpa" DECIMAL(12,4),
    "roas" DOUBLE PRECISION,
    "thumbstop_rate" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "creative_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "shopify_customer_id" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "first_order_at" TIMESTAMP(3),
    "source_channel" TEXT,
    "total_orders" INTEGER NOT NULL DEFAULT 0,
    "ltv" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "email_consent" BOOLEAN NOT NULL DEFAULT false,
    "sms_consent" BOOLEAN NOT NULL DEFAULT false,
    "klaviyo_profile_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "shopify_order_id" TEXT,
    "customer_id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "subtotal" DECIMAL(14,4) NOT NULL,
    "discounts" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "shipping_revenue" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "tax" DECIMAL(14,4) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,4) NOT NULL,
    "landed_cost_total" DECIMAL(14,4),
    "fulfillment_cost_total" DECIMAL(14,4),
    "ad_cost_allocated" DECIMAL(14,4),
    "net_margin" DECIMAL(14,4),
    "risk_status" "RiskStatus" NOT NULL DEFAULT 'low',
    "fulfillment_status" "FulfillmentStatus" NOT NULL DEFAULT 'unfulfilled',
    "financial_status" "FinancialStatus" NOT NULL DEFAULT 'pending',
    "placed_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "product_id" TEXT,
    "variant_id" TEXT,
    "quantity" INTEGER NOT NULL,
    "sale_price" DECIMAL(14,4) NOT NULL,
    "unit_cost" DECIMAL(14,4),
    "line_margin" DECIMAL(14,4),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tickets" (
    "id" TEXT NOT NULL,
    "customer_id" TEXT NOT NULL,
    "order_id" TEXT,
    "source" "TicketSource" NOT NULL,
    "issue_type" "TicketIssueType" NOT NULL,
    "sentiment" "Sentiment",
    "auto_resolution_eligible" BOOLEAN NOT NULL DEFAULT false,
    "draft_response" TEXT,
    "final_resolution" TEXT,
    "refund_amount" DECIMAL(14,4),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_runs" (
    "id" TEXT NOT NULL,
    "workflow_name" TEXT NOT NULL,
    "trigger_type" "TriggerType" NOT NULL,
    "trigger_ref" TEXT,
    "status" "WorkflowStatus" NOT NULL DEFAULT 'running',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approvals" (
    "id" TEXT NOT NULL,
    "entity_type" "ApprovalEntityType" NOT NULL,
    "entity_id" TEXT NOT NULL,
    "approval_stage" "ApprovalStage" NOT NULL,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'pending',
    "decided_by" TEXT,
    "decision_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMP(3),

    CONSTRAINT "approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "source_system" TEXT NOT NULL,
    "event_name" TEXT NOT NULL,
    "payload_json" JSONB,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "idempotency_key" TEXT,
    "processing_status" "EventProcessingStatus" NOT NULL DEFAULT 'received',

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "actor_type" "AuditActorType" NOT NULL,
    "actor_ref" TEXT,
    "before_json" JSONB,
    "after_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "products_sku_key" ON "products"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "product_variants_sku_key" ON "product_variants"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "customers_shopify_customer_id_key" ON "customers"("shopify_customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "customers_email_key" ON "customers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "orders_shopify_order_id_key" ON "orders"("shopify_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "events_idempotency_key_key" ON "events"("idempotency_key");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "product_candidates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "creative_assets" ADD CONSTRAINT "creative_assets_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
