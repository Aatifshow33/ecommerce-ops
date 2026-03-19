/**
 * Prisma seed script — Phase 2
 * Populates the database with realistic sample data for local development.
 * Run: pnpm --filter api db:seed
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ log: ["warn", "error"] });

async function main() {
  console.log("🌱  Seeding database...");

  // ── Wipe existing seed data (order matters due to FK constraints) ────────────
  await prisma.auditLog.deleteMany();
  await prisma.event.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.workflowRun.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.creativeAsset.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.supplier.deleteMany();
  await prisma.productCandidate.deleteMany();

  // ── Product Candidates ───────────────────────────────────────────────────────

  const candidatePostureCorrector = await prisma.productCandidate.create({
    data: {
      source: "TikTok Shop",
      sourceUrl: "https://www.tiktok.com/shop/product/posture-corrector-v2",
      normalizedName: "Posture Corrector V2",
      productFamily: "Health & Wellness",
      problemStatement: "Desk workers experience chronic back pain and poor posture from prolonged sitting.",
      targetAudience: "Remote workers aged 25–45 with sedentary desk jobs",
      estimatedPriceBand: "25–40",
      estimatedMarginBand: "55–65",
      shippingRisk: "low",
      policyRisk: "low",
      saturationScore: 5.2,
      demandScore: 8.7,
      visualDemoScore: 9.1,
      overallScore: 8.4,
      status: "approved",
      notes: "Strong VSL potential. Hero product candidate for Q1.",
    },
  });

  const candidateLEDMask = await prisma.productCandidate.create({
    data: {
      source: "AliExpress",
      sourceUrl: "https://www.aliexpress.com/item/led-skin-mask-v3",
      normalizedName: "LED Skin Therapy Mask Pro",
      productFamily: "Beauty & Skincare",
      problemStatement: "Consumers want at-home alternatives to expensive dermatology LED treatments.",
      targetAudience: "Women 28–50 interested in anti-aging and skincare",
      estimatedPriceBand: "45–75",
      estimatedMarginBand: "60–70",
      shippingRisk: "medium",
      policyRisk: "low",
      saturationScore: 6.8,
      demandScore: 8.1,
      visualDemoScore: 8.9,
      overallScore: 7.9,
      status: "scoring",
      notes: "Needs deeper supplier vetting. Competitor ROAS declining.",
    },
  });

  const candidatePetFeeder = await prisma.productCandidate.create({
    data: {
      source: "Internal Research",
      sourceUrl: null,
      normalizedName: "Smart Auto Pet Feeder",
      productFamily: "Pet Supplies",
      problemStatement: "Pet owners struggle to maintain consistent feeding schedules during travel.",
      targetAudience: "Dog and cat owners who travel 2+ times per year",
      estimatedPriceBand: "50–90",
      estimatedMarginBand: "45–55",
      shippingRisk: "medium",
      policyRisk: "low",
      saturationScore: 7.1,
      demandScore: 7.4,
      visualDemoScore: 7.0,
      overallScore: 7.0,
      status: "discovered",
      notes: "Market is large but competitive. Awaiting saturation analysis.",
    },
  });

  // ── Suppliers ────────────────────────────────────────────────────────────────

  const supplierZhenHao = await prisma.supplier.create({
    data: {
      productFamily: "Health & Wellness",
      supplierName: "ZhenHao Medical Products Co.",
      country: "CN",
      contactName: "Li Wei",
      contactEmail: "liwei@zhenhao-med.com",
      moq: 200,
      unitCost: 4.80,
      packagingCost: 0.60,
      shippingCostEstimate: 2.20,
      leadTimeDays: 18,
      defectRateEstimate: 0.012,
      sampleStatus: "received",
      verificationStatus: "verified",
      paymentTerms: "30% deposit, 70% before shipping",
      incoterms: "FOB",
      notes: "Reliable. Passed quality audit Feb 2025. Preferred supplier for posture products.",
    },
  });

  const supplierBeautyGlow = await prisma.supplier.create({
    data: {
      productFamily: "Beauty & Skincare",
      supplierName: "BeautyGlow Tech Ltd",
      country: "CN",
      contactName: "Amy Zhang",
      contactEmail: "amy@beautyglow-tech.cn",
      moq: 150,
      unitCost: 11.40,
      packagingCost: 1.20,
      shippingCostEstimate: 3.50,
      leadTimeDays: 22,
      defectRateEstimate: 0.018,
      sampleStatus: "requested",
      verificationStatus: "unverified",
      paymentTerms: "50% deposit, 50% on delivery",
      incoterms: "EXW",
      notes: "Awaiting sample review. Strong product photos but quality unconfirmed.",
    },
  });

  // ── Products ─────────────────────────────────────────────────────────────────

  const productPosture = await prisma.product.create({
    data: {
      candidateId: candidatePostureCorrector.id,
      supplierId: supplierZhenHao.id,
      sku: "HLTH-POST-001",
      title: "ErgoFix Posture Corrector",
      offerName: "ErgoFix — The Posture Reset",
      category: "Health & Wellness",
      weightGrams: 180,
      landedCost: 7.60,
      targetPrice: 34.99,
      compareAtPrice: 49.99,
      grossMarginTarget: 0.62,
      returnRisk: "low",
      status: "draft",
    },
  });

  // ── Product Variants ─────────────────────────────────────────────────────────

  await prisma.productVariant.createMany({
    data: [
      {
        productId: productPosture.id,
        sku: "HLTH-POST-001-S",
        option1: "Small",
        price: 34.99,
        cost: 7.60,
        inventoryPolicy: "deny",
      },
      {
        productId: productPosture.id,
        sku: "HLTH-POST-001-M",
        option1: "Medium",
        price: 34.99,
        cost: 7.60,
        inventoryPolicy: "deny",
      },
      {
        productId: productPosture.id,
        sku: "HLTH-POST-001-L",
        option1: "Large",
        price: 34.99,
        cost: 7.60,
        inventoryPolicy: "deny",
      },
    ],
  });

  // ── Creative Assets ──────────────────────────────────────────────────────────

  await prisma.creativeAsset.createMany({
    data: [
      {
        productId: productPosture.id,
        angle: "problem_aware",
        hook: "If you sit at a desk all day, watch this…",
        format: "video",
        primaryClaim: "Fix your posture in 14 days or your money back",
        status: "live",
        ctr: 0.043,
        cvr: 0.031,
        cpa: 12.40,
        roas: 2.82,
        thumbstopRate: 0.38,
      },
      {
        productId: productPosture.id,
        angle: "social_proof",
        hook: "12,000 desk workers already fixed their back pain",
        format: "ugc",
        primaryClaim: "Real results from real remote workers",
        status: "approved",
        ctr: null,
        cvr: null,
        cpa: null,
        roas: null,
        thumbstopRate: null,
      },
    ],
  });

  // ── Customers ────────────────────────────────────────────────────────────────

  const customer1 = await prisma.customer.create({
    data: {
      shopifyCustomerId: "shopify_cust_001",
      email: "sarah.chen@example.com",
      phone: "+1-415-555-0101",
      firstOrderAt: new Date("2025-11-03"),
      sourceChannel: "paid_social",
      totalOrders: 2,
      ltv: 79.98,
      emailConsent: true,
      smsConsent: false,
      klaviyoProfileId: "klav_001_sarah",
    },
  });

  const customer2 = await prisma.customer.create({
    data: {
      shopifyCustomerId: "shopify_cust_002",
      email: "marcus.okafor@example.com",
      phone: "+1-312-555-0187",
      firstOrderAt: new Date("2025-12-15"),
      sourceChannel: "organic_search",
      totalOrders: 1,
      ltv: 34.99,
      emailConsent: true,
      smsConsent: true,
      klaviyoProfileId: "klav_002_marcus",
    },
  });

  const customer3 = await prisma.customer.create({
    data: {
      shopifyCustomerId: "shopify_cust_003",
      email: "priya.nair@example.com",
      phone: null,
      firstOrderAt: new Date("2026-01-08"),
      sourceChannel: "email",
      totalOrders: 3,
      ltv: 124.97,
      emailConsent: true,
      smsConsent: false,
      klaviyoProfileId: "klav_003_priya",
    },
  });

  // ── Orders ───────────────────────────────────────────────────────────────────

  const order1 = await prisma.order.create({
    data: {
      shopifyOrderId: "shopify_order_4001",
      customerId: customer1.id,
      orderNumber: "EO-4001",
      currency: "USD",
      subtotal: 34.99,
      discounts: 0,
      shippingRevenue: 0,
      tax: 3.06,
      total: 38.05,
      landedCostTotal: 7.60,
      fulfillmentCostTotal: 3.20,
      adCostAllocated: 12.40,
      netMargin: 14.85,
      riskStatus: "low",
      fulfillmentStatus: "fulfilled",
      financialStatus: "paid",
      placedAt: new Date("2025-11-03T14:22:00Z"),
    },
  });

  const order2 = await prisma.order.create({
    data: {
      shopifyOrderId: "shopify_order_4002",
      customerId: customer2.id,
      orderNumber: "EO-4002",
      currency: "USD",
      subtotal: 34.99,
      discounts: 5.00,
      shippingRevenue: 0,
      tax: 2.62,
      total: 32.61,
      landedCostTotal: 7.60,
      fulfillmentCostTotal: 3.20,
      adCostAllocated: 0,
      netMargin: 21.81,
      riskStatus: "low",
      fulfillmentStatus: "fulfilled",
      financialStatus: "paid",
      placedAt: new Date("2025-12-15T09:41:00Z"),
    },
  });

  const order3 = await prisma.order.create({
    data: {
      shopifyOrderId: "shopify_order_4003",
      customerId: customer3.id,
      orderNumber: "EO-4003",
      currency: "USD",
      subtotal: 34.99,
      discounts: 0,
      shippingRevenue: 0,
      tax: 3.06,
      total: 38.05,
      landedCostTotal: 7.60,
      fulfillmentCostTotal: null,
      adCostAllocated: 12.40,
      netMargin: null,
      riskStatus: "medium",
      fulfillmentStatus: "unfulfilled",
      financialStatus: "paid",
      placedAt: new Date("2026-03-18T16:55:00Z"),
    },
  });

  // ── Order Items ──────────────────────────────────────────────────────────────

  await prisma.orderItem.createMany({
    data: [
      {
        orderId: order1.id,
        productId: productPosture.id,
        quantity: 1,
        salePrice: 34.99,
        unitCost: 7.60,
        lineMargin: 27.39,
      },
      {
        orderId: order2.id,
        productId: productPosture.id,
        quantity: 1,
        salePrice: 29.99,
        unitCost: 7.60,
        lineMargin: 22.39,
      },
      {
        orderId: order3.id,
        productId: productPosture.id,
        quantity: 1,
        salePrice: 34.99,
        unitCost: 7.60,
        lineMargin: 27.39,
      },
    ],
  });

  // ── Tickets ──────────────────────────────────────────────────────────────────

  await prisma.ticket.createMany({
    data: [
      {
        customerId: customer1.id,
        orderId: order1.id,
        source: "email",
        issueType: "shipping_delay",
        sentiment: "neutral",
        autoResolutionEligible: true,
        draftResponse:
          "Hi Sarah, your order shipped on Nov 5 and is expected by Nov 10 via USPS. Tracking: 9400111899…",
        finalResolution: "Tracking provided. Customer satisfied.",
        refundAmount: null,
        resolvedAt: new Date("2025-11-07T10:15:00Z"),
      },
      {
        customerId: customer3.id,
        orderId: order3.id,
        source: "chat",
        issueType: "refund_request",
        sentiment: "negative",
        autoResolutionEligible: false,
        draftResponse: null,
        finalResolution: null,
        refundAmount: 34.99,
        resolvedAt: null,
      },
    ],
  });

  // ── Workflow Runs ────────────────────────────────────────────────────────────

  await prisma.workflowRun.createMany({
    data: [
      {
        workflowName: "candidate-scoring-pipeline",
        triggerType: "scheduled",
        triggerRef: "cron:daily-0600",
        status: "completed",
        startedAt: new Date("2026-03-19T06:00:00Z"),
        completedAt: new Date("2026-03-19T06:02:14Z"),
        errorMessage: null,
      },
      {
        workflowName: "order-margin-calculator",
        triggerType: "event",
        triggerRef: `order:${order3.id}`,
        status: "completed",
        startedAt: new Date("2026-03-18T16:55:30Z"),
        completedAt: new Date("2026-03-18T16:55:31Z"),
        errorMessage: null,
      },
      {
        workflowName: "ticket-auto-responder",
        triggerType: "event",
        triggerRef: "ticket:new",
        status: "failed",
        startedAt: new Date("2026-03-19T08:12:00Z"),
        completedAt: null,
        errorMessage: "LLM provider timeout after 30s",
      },
    ],
  });

  // ── Approvals ────────────────────────────────────────────────────────────────

  await prisma.approval.createMany({
    data: [
      {
        entityType: "product_candidate",
        entityId: candidatePostureCorrector.id,
        approvalStage: "scoring_review",
        status: "approved",
        decidedBy: "ops-team",
        decisionNotes: "Strong demand score. Approve for supplier sourcing.",
        decidedAt: new Date("2026-01-15T11:00:00Z"),
      },
      {
        entityType: "supplier",
        entityId: supplierZhenHao.id,
        approvalStage: "supplier_review",
        status: "approved",
        decidedBy: "ops-team",
        decisionNotes: "Sample quality passed. Lead time acceptable.",
        decidedAt: new Date("2026-02-01T14:30:00Z"),
      },
      {
        entityType: "product",
        entityId: productPosture.id,
        approvalStage: "launch_review",
        status: "pending",
        decidedBy: null,
        decisionNotes: null,
        decidedAt: null,
      },
    ],
  });

  // ── Events ───────────────────────────────────────────────────────────────────

  await prisma.event.createMany({
    data: [
      {
        entityType: "order",
        entityId: order1.id,
        sourceSystem: "shopify",
        eventName: "orders/paid",
        payloadJson: { shopify_order_id: "shopify_order_4001", total_price: "38.05", currency: "USD" },
        occurredAt: new Date("2025-11-03T14:22:05Z"),
        idempotencyKey: "shopify-orders-paid-4001",
        processingStatus: "processed",
      },
      {
        entityType: "order",
        entityId: order3.id,
        sourceSystem: "shopify",
        eventName: "orders/paid",
        payloadJson: { shopify_order_id: "shopify_order_4003", total_price: "38.05", currency: "USD" },
        occurredAt: new Date("2026-03-18T16:55:02Z"),
        idempotencyKey: "shopify-orders-paid-4003",
        processingStatus: "processed",
      },
      {
        entityType: "workflow",
        entityId: null,
        sourceSystem: "n8n",
        eventName: "workflow/run-failed",
        payloadJson: { workflow: "ticket-auto-responder", error: "LLM provider timeout after 30s" },
        occurredAt: new Date("2026-03-19T08:12:30Z"),
        idempotencyKey: "n8n-run-failed-20260319-081200",
        processingStatus: "processed",
      },
    ],
  });

  // ── Audit Logs ───────────────────────────────────────────────────────────────

  await prisma.auditLog.createMany({
    data: [
      {
        entityType: "product_candidate",
        entityId: candidatePostureCorrector.id,
        action: "update",
        actorType: "user",
        actorRef: "ops-team",
        beforeJson: { status: "scoring" },
        afterJson: { status: "approved" },
      },
      {
        entityType: "supplier",
        entityId: supplierZhenHao.id,
        action: "update",
        actorType: "user",
        actorRef: "ops-team",
        beforeJson: { verificationStatus: "unverified" },
        afterJson: { verificationStatus: "verified" },
      },
      {
        entityType: "product",
        entityId: productPosture.id,
        action: "create",
        actorType: "system",
        actorRef: "candidate-scoring-pipeline",
        beforeJson: null,
        afterJson: { sku: "HLTH-POST-001", status: "draft" },
      },
    ],
  });

  console.log("✅  Seed complete.");
  console.log(`   Candidates : 3`);
  console.log(`   Suppliers  : 2`);
  console.log(`   Products   : 1 (with 3 variants, 2 creatives)`);
  console.log(`   Customers  : 3`);
  console.log(`   Orders     : 3 (with 3 order items)`);
  console.log(`   Tickets    : 2`);
  console.log(`   Workflows  : 3 runs`);
  console.log(`   Approvals  : 3`);
  console.log(`   Events     : 3`);
  console.log(`   Audit logs : 3`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
