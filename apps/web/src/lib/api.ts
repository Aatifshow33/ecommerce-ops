/**
 * Minimal API client for the admin dashboard — Phase 5, hardened Phase 59.
 *
 * Used by Next.js 14 server components to fetch data at request time.
 * Falls back gracefully when the API is unreachable so the dashboard
 * never hard-crashes during development.
 *
 * API_URL defaults to http://localhost:3001 and can be overridden via
 * the API_URL environment variable (server-side only — no NEXT_PUBLIC_ needed).
 */

import { LastPublishRunSchema } from "@ecommerce-ops/shared";
import type { LastPublishRunData } from "@ecommerce-ops/shared";

const API_URL =
  (typeof process !== "undefined" && process.env["API_URL"]) ||
  "http://localhost:3001";

interface ApiListResponse<T> {
  success: boolean;
  data?: {
    items: T[];
    total: number;
    page: number;
    limit: number;
    hasNextPage: boolean;
  };
  error?: string;
}

async function fetchList<T>(
  path: string,
  params?: Record<string, string>
): Promise<{ items: T[]; total: number } | null> {
  try {
    const url = new URL(`${API_URL}${path}`);
    if (params) {
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
    }
    const res = await fetch(url.toString(), {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as ApiListResponse<T>;
    if (!json.success || !json.data) return null;
    return { items: json.data.items, total: json.data.total };
  } catch {
    return null;
  }
}

/** Fetch just the total count for a list endpoint (limit=1 query). */
export async function fetchCount(
  path: string,
  params?: Record<string, string>
): Promise<number | null> {
  const result = await fetchList<unknown>(path, {
    ...params,
    limit: "1",
    page: "1",
  });
  return result?.total ?? null;
}

// ── Domain-specific fetchers ──────────────────────────────────────────────────

export interface CandidateSummary {
  id: string;
  normalizedName: string;
  productFamily: string;
  status: string;
  overallScore: number | null;
  source: string;
}

/** Canonical wire-format shape of a lastPublishRun entry — shared with API via @ecommerce-ops/shared. */
export type LastPublishRun = LastPublishRunData;

export interface ProductSummary {
  id: string;
  sku: string;
  title: string;
  status: string;
  shopifyProductId: string | null;
  grossMarginTarget: number | null;
  targetPrice: string | null;
  updatedAt: string;
  lastPublishRun: LastPublishRun | null;
  /** completedAt of the most recent successful publish run */
  lastSuccessfulPublishAt: string | null;
  /** true when the product was modified locally after its last successful Shopify sync */
  shopifyDrifted: boolean;
  /** null = not Shopify-linked; "ok" = variant row + ID present; otherwise identifies the gap */
  shopifyVariantIntegrity: "ok" | "no_variant_row" | "missing_shopify_variant_id" | null;
  supplier?: { supplierName: string } | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  financialStatus: string;
  fulfillmentStatus: string;
  riskStatus: string;
  total: string;
  placedAt: string;
  customer?: { email: string } | null;
}

export async function getCandidates(limit = 20) {
  return fetchList<CandidateSummary>("/api/candidates", {
    limit: String(limit),
  });
}

export async function getProducts(limit = 20) {
  const result = await fetchList<ProductSummary>("/api/products", {
    limit: String(limit),
  });
  if (!result) return null;
  return {
    ...result,
    items: result.items.map((item) => {
      const parsed = LastPublishRunSchema.nullable().safeParse(item.lastPublishRun);
      if (!parsed.success) {
        // An invalid non-null lastPublishRun is a contract violation — throw so the
        // caller sees a deterministic failure rather than a silent null that looks like
        // "product has no publish runs".
        throw new Error(
          `lastPublishRun contract violation for product ${item.id}: ${parsed.error.issues.map((i) => i.message).join(", ")}`
        );
      }
      return { ...item, lastPublishRun: parsed.data };
    }),
  };
}

export async function getOrders(limit = 20) {
  return fetchList<OrderSummary>("/api/orders", { limit: String(limit) });
}

export interface TicketSummary {
  id: string;
  issueType: string;
  source: string;
  sentiment: string | null;
  resolvedAt: string | null;
  createdAt: string;
  customer?: { id: string; email: string } | null;
  order?: { id: string; orderNumber: string } | null;
}

export async function getTickets(limit = 40) {
  return fetchList<TicketSummary>("/api/tickets", { limit: String(limit) });
}

export interface SupplierSummary {
  id: string;
  supplierName: string;
  country: string;
  productFamily: string;
  verificationStatus: string;
  sampleStatus: string;
  moq: number | null;
  unitCost: string | null;
  contactEmail: string | null;
}

export async function getSuppliers(limit = 20) {
  return fetchList<SupplierSummary>("/api/suppliers", { limit: String(limit) });
}

export interface WorkflowRunSummary {
  id: string;
  workflowName: string;
  triggerType: string;
  triggerRef: string | null;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export async function getWorkflowRuns(
  limit = 30,
  params?: { workflowName?: string; status?: string }
) {
  return fetchList<WorkflowRunSummary>("/api/workflows/runs", {
    limit: String(limit),
    ...(params?.workflowName && { workflowName: params.workflowName }),
    ...(params?.status && { status: params.status }),
  });
}

export interface CreativeSummary {
  id: string;
  productId: string;
  format: string;
  angle: string | null;
  hook: string | null;
  status: string;
  ctr: number | null;
  roas: number | null;
  cpa: string | null;
  createdAt: string;
  product?: { id: string; sku: string; title: string } | null;
}

export async function getCreatives(limit = 50) {
  return fetchList<CreativeSummary>("/api/creatives", { limit: String(limit) });
}

export interface AuditLogSummary {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actorType: string;
  actorRef: string | null;
  beforeJson: Record<string, unknown> | null;
  afterJson: Record<string, unknown> | null;
  createdAt: string;
}

export async function getAuditLogs(
  limit = 50,
  params?: { entityType?: string; entityId?: string; action?: string }
) {
  return fetchList<AuditLogSummary>("/api/audit-logs", {
    limit: String(limit),
    ...(params?.entityType && { entityType: params.entityType }),
    ...(params?.entityId && { entityId: params.entityId }),
    ...(params?.action && { action: params.action }),
  });
}
