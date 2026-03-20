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

// ── Tickets ───────────────────────────────────────────────────────────────────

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
