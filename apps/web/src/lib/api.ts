/**
 * Minimal API client for the admin dashboard — Phase 5.
 *
 * Used by Next.js 14 server components to fetch data at request time.
 * Falls back gracefully when the API is unreachable so the dashboard
 * never hard-crashes during development.
 *
 * API_URL defaults to http://localhost:3001 and can be overridden via
 * the API_URL environment variable (server-side only — no NEXT_PUBLIC_ needed).
 */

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

// ── Domain-specific fetchers ──────────────────────────────────────────────────

export interface CandidateSummary {
  id: string;
  normalizedName: string;
  productFamily: string;
  status: string;
  overallScore: number | null;
  source: string;
}

export interface ProductSummary {
  id: string;
  sku: string;
  title: string;
  status: string;
  grossMarginTarget: number | null;
  targetPrice: string | null;
  supplier?: { supplierName: string } | null;
}

export interface OrderSummary {
  id: string;
  orderNumber: string;
  financialStatus: string;
  fulfillmentStatus: string;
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
  return fetchList<ProductSummary>("/api/products", {
    limit: String(limit),
  });
}

export async function getOrders(limit = 20) {
  return fetchList<OrderSummary>("/api/orders", { limit: String(limit) });
}

export interface TicketSummary {
  id: string;
  issueType: string;
  source: string;
  resolvedAt: string | null;
  createdAt: string;
  customer?: { id: string; email: string } | null;
  order?: { id: string; orderNumber: string } | null;
}

export async function getTickets(limit = 40) {
  return fetchList<TicketSummary>("/api/tickets", { limit: String(limit) });
}
