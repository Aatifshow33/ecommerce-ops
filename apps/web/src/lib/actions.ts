/**
 * Server actions for dashboard operator mutations — Phase 6.
 *
 * All actions call the Fastify API over HTTP so the web app stays
 * decoupled from the API's database layer.  They validate the minimum
 * required fields client-side before sending, then return a typed
 * ActionResult that client components can inspect for error display.
 */

"use server";

import { revalidatePath } from "next/cache";
import { mapCheckReconcileApiData } from "./reconcile-map";
import {
  ReconcileResponseDataSchema,
  summarizeReconcileContractIssues,
  PublishResponseDataSchema,
  ResyncResponseDataSchema,
} from "@ecommerce-ops/shared";
import type {
  ReconcileFieldDiff,
  ReconcileLocalSnapshot,
  ReconcileRemoteSnapshot,
  ReconcileStatus,
  RecommendedAction,
  ShopifyVariantIntegrity,
  ReconcileContractErrorCode,
} from "@ecommerce-ops/shared";

const API_URL =
  (typeof process !== "undefined" && process.env["API_URL"]) ||
  "http://localhost:3001";

export type ActionResult = { success: true } | { error: string };

// ── Internal helpers ──────────────────────────────────────────────────────────

async function apiPost(path: string, body: unknown): Promise<ActionResult> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { success: boolean; error?: string };
    if (!json.success) return { error: json.error ?? "Request failed" };
    return { success: true };
  } catch {
    return { error: "API unavailable — is the server running?" };
  }
}

async function apiPatch(path: string, body: unknown): Promise<ActionResult> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { success: boolean; error?: string };
    if (!json.success) return { error: json.error ?? "Request failed" };
    return { success: true };
  } catch {
    return { error: "API unavailable — is the server running?" };
  }
}

// ── Candidates ────────────────────────────────────────────────────────────────

export async function createCandidateAction(
  formData: FormData
): Promise<ActionResult> {
  const source = (formData.get("source") as string | null)?.trim();
  const normalizedName = (
    formData.get("normalizedName") as string | null
  )?.trim();
  const productFamily = (
    formData.get("productFamily") as string | null
  )?.trim();
  const scoreRaw = (formData.get("overallScore") as string | null)?.trim();

  if (!source || !normalizedName || !productFamily) {
    return { error: "Source, name, and product family are required" };
  }

  const body: Record<string, unknown> = { source, normalizedName, productFamily };

  if (scoreRaw) {
    const score = parseFloat(scoreRaw);
    if (isNaN(score) || score < 0 || score > 10) {
      return { error: "Score must be a number between 0 and 10" };
    }
    body["overallScore"] = score;
  }

  const result = await apiPost("/api/candidates", body);
  if ("success" in result) revalidatePath("/candidates");
  return result;
}

export async function updateCandidateAction(
  id: string,
  fields: Record<string, unknown>
): Promise<ActionResult> {
  const result = await apiPatch(`/api/candidates/${id}`, fields);
  if ("success" in result) revalidatePath("/candidates");
  return result;
}

// ── Products ──────────────────────────────────────────────────────────────────

export async function createProductAction(
  formData: FormData
): Promise<ActionResult> {
  const sku = (formData.get("sku") as string | null)?.trim();
  const title = (formData.get("title") as string | null)?.trim();
  const landedCostRaw = (formData.get("landedCost") as string | null)?.trim();
  const targetPriceRaw = (
    formData.get("targetPrice") as string | null
  )?.trim();
  const category = (formData.get("category") as string | null)?.trim();

  if (!sku || !title) {
    return { error: "SKU and title are required" };
  }

  const body: Record<string, unknown> = { sku, title };

  if (landedCostRaw) {
    const v = parseFloat(landedCostRaw);
    if (isNaN(v) || v < 0)
      return { error: "Landed cost must be a non-negative number" };
    body["landedCost"] = v;
  }
  if (targetPriceRaw) {
    const v = parseFloat(targetPriceRaw);
    if (isNaN(v) || v < 0)
      return { error: "Target price must be a non-negative number" };
    body["targetPrice"] = v;
  }
  if (category) body["category"] = category;

  const result = await apiPost("/api/products", body);
  if ("success" in result) revalidatePath("/products");
  return result;
}

export async function updateProductAction(
  id: string,
  fields: Record<string, unknown>
): Promise<ActionResult> {
  const result = await apiPatch(`/api/products/${id}`, fields);
  if ("success" in result) revalidatePath("/products");
  return result;
}

export type PublishResult =
  | { success: true; shopifyProductId: string; created: boolean }
  | { error: string };

export async function publishProductAction(id: string): Promise<PublishResult> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const json = (await res.json()) as { success: boolean; error?: string; data?: unknown };
    if (!json.success) {
      return { error: json.error ?? "Publish failed" };
    }
    const parsed = PublishResponseDataSchema.safeParse(json.data);
    if (!parsed.success) {
      return { error: "Publish response does not match expected contract" };
    }
    revalidatePath("/products");
    return {
      success: true,
      shopifyProductId: parsed.data.shopifyProductId,
      created: parsed.data.created,
    };
  } catch {
    return { error: "API unavailable — is the server running?" };
  }
}

export type ResyncResult =
  | { success: true; shopifyProductId: string }
  | { error: string };

export async function resyncProductAction(id: string): Promise<ResyncResult> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}/resync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    const json = (await res.json()) as { success: boolean; error?: string; data?: unknown };
    if (!json.success) {
      return { error: json.error ?? "Resync failed" };
    }
    const parsed = ResyncResponseDataSchema.safeParse(json.data);
    if (!parsed.success) {
      return { error: "Resync response does not match expected contract" };
    }
    revalidatePath("/products");
    return {
      success: true,
      shopifyProductId: parsed.data.shopifyProductId,
    };
  } catch {
    return { error: "API unavailable — is the server running?" };
  }
}

// ── Reconciliation ────────────────────────────────────────────────────────────

// ReconcileFieldDiff, ReconcileLocalSnapshot, ReconcileRemoteSnapshot,
// ReconcileStatus, RecommendedAction, and ShopifyVariantIntegrity are
// canonical shared types from @ecommerce-ops/shared.
export type {
  ReconcileFieldDiff,
  ReconcileLocalSnapshot,
  ReconcileRemoteSnapshot,
};

export type CheckReconcileResult =
  | {
      success: true;
      status: ReconcileStatus;
      recommendedAction: RecommendedAction;
      shopifyDrifted: boolean;
      shopifyVariantIntegrity: ShopifyVariantIntegrity;
      diffs: ReconcileFieldDiff[];
      local: ReconcileLocalSnapshot;
      remote: ReconcileRemoteSnapshot;
      checkedAt: string;
      shopifyProductId: string;
    }
  | { error: string; code?: ReconcileContractErrorCode };

/** Fetch current Shopify state for a linked product and compare with local data. */
export async function checkReconciliationAction(
  id: string
): Promise<CheckReconcileResult> {
  try {
    const res = await fetch(`${API_URL}/api/products/${id}/reconcile`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    const json = (await res.json()) as {
      success: boolean;
      error?: string;
      data?: {
        status: string;
        recommendedAction: string;
        shopifyDrifted: boolean;
        shopifyVariantIntegrity: ShopifyVariantIntegrity;
        diffs: ReconcileFieldDiff[];
        local: ReconcileLocalSnapshot;
        remote: ReconcileRemoteSnapshot;
        checkedAt: string;
        shopifyProductId: string;
      };
    };
    if (!json.success) {
      return { error: json.error ?? "Reconcile check failed" };
    }
    const parsed = ReconcileResponseDataSchema.safeParse(json.data);
    if (!parsed.success) {
      const failure = summarizeReconcileContractIssues(parsed.error);
      return { error: "Reconcile response does not match expected contract", code: failure.code };
    }
    return mapCheckReconcileApiData(parsed.data);
  } catch {
    return { error: "API unavailable — is the server running?" };
  }
}

// ── Creatives ─────────────────────────────────────────────────────────────────

export async function createCreativeAction(
  formData: FormData
): Promise<ActionResult> {
  const productId = (formData.get("productId") as string | null)?.trim();
  const format = (formData.get("format") as string | null)?.trim();
  const hook = (formData.get("hook") as string | null)?.trim();
  const angle = (formData.get("angle") as string | null)?.trim();
  const primaryClaim = (formData.get("primaryClaim") as string | null)?.trim();

  if (!productId || !format) {
    return { error: "Product ID and format are required" };
  }

  const body: Record<string, unknown> = { productId, format };
  if (hook) body["hook"] = hook;
  if (angle) body["angle"] = angle;
  if (primaryClaim) body["primaryClaim"] = primaryClaim;

  const result = await apiPost("/api/creatives", body);
  if ("success" in result) revalidatePath("/creatives");
  return result;
}

export async function updateCreativeStatusAction(
  id: string,
  fields: Record<string, unknown>
): Promise<ActionResult> {
  const result = await apiPatch(`/api/creatives/${id}`, fields);
  if ("success" in result) revalidatePath("/creatives");
  return result;
}

// ── Suppliers ─────────────────────────────────────────────────────────────────

export async function createSupplierAction(
  formData: FormData
): Promise<ActionResult> {
  const supplierName = (formData.get("supplierName") as string | null)?.trim();
  const productFamily = (formData.get("productFamily") as string | null)?.trim();
  const country = (formData.get("country") as string | null)?.trim();
  const contactEmail = (formData.get("contactEmail") as string | null)?.trim();
  const contactName = (formData.get("contactName") as string | null)?.trim();
  const unitCostRaw = (formData.get("unitCost") as string | null)?.trim();
  const leadTimeDaysRaw = (formData.get("leadTimeDays") as string | null)?.trim();

  if (!supplierName || !productFamily || !country) {
    return { error: "Supplier name, product family, and country are required" };
  }

  const body: Record<string, unknown> = { supplierName, productFamily, country };

  if (contactEmail) body["contactEmail"] = contactEmail;
  if (contactName) body["contactName"] = contactName;

  if (unitCostRaw) {
    const v = parseFloat(unitCostRaw);
    if (isNaN(v) || v < 0) return { error: "Unit cost must be a non-negative number" };
    body["unitCost"] = v;
  }

  if (leadTimeDaysRaw) {
    const v = parseInt(leadTimeDaysRaw, 10);
    if (isNaN(v) || v <= 0) return { error: "Lead time must be a positive integer" };
    body["leadTimeDays"] = v;
  }

  const result = await apiPost("/api/suppliers", body);
  if ("success" in result) revalidatePath("/suppliers");
  return result;
}

export async function updateSupplierAction(
  id: string,
  fields: Record<string, unknown>
): Promise<ActionResult> {
  const result = await apiPatch(`/api/suppliers/${id}`, fields);
  if ("success" in result) revalidatePath("/suppliers");
  return result;
}

// ── Orders ────────────────────────────────────────────────────────────────────

export async function updateOrderAction(
  id: string,
  fields: Record<string, unknown>
): Promise<ActionResult> {
  const result = await apiPatch(`/api/orders/${id}`, fields);
  if ("success" in result) revalidatePath("/orders");
  return result;
}

// ── Tickets ───────────────────────────────────────────────────────────────────

export async function updateTicketSentimentAction(
  id: string,
  sentiment: string | null
): Promise<ActionResult> {
  const result = await apiPatch(`/api/tickets/${id}`, { sentiment });
  if ("success" in result) revalidatePath("/support");
  return result;
}

export async function resolveTicketAction(
  id: string,
  formData: FormData
): Promise<ActionResult> {
  const finalResolution = (
    formData.get("finalResolution") as string | null
  )?.trim();
  const refundRaw = (formData.get("refundAmount") as string | null)?.trim();

  if (!finalResolution) {
    return { error: "Resolution text is required" };
  }

  const body: Record<string, unknown> = { finalResolution };

  if (refundRaw) {
    const v = parseFloat(refundRaw);
    if (isNaN(v) || v < 0)
      return { error: "Refund amount must be a non-negative number" };
    body["refundAmount"] = v;
  }

  const result = await apiPatch(`/api/tickets/${id}/resolve`, body);
  if ("success" in result) revalidatePath("/support");
  return result;
}
