/**
 * Shopify Admin REST client — Phase 10.
 *
 * Thin wrapper around the Shopify Admin REST API.
 * Uses native fetch — no external SDK dependency.
 *
 * API version is pinned at 2024-01 for stability.
 * All errors surface as typed ShopifyApiError or ShopifyCredentialsMissingError
 * so callers can classify them without inspecting raw HTTP status codes.
 */

const SHOPIFY_API_VERSION = "2024-01";

// ── Credential config ─────────────────────────────────────────────────────────

export interface ShopifyClientConfig {
  storeDomain: string; // e.g. "my-store.myshopify.com" or "my-store"
  accessToken: string;
}

/** Resolve to a canonical "store.myshopify.com" domain */
function normalizeDomain(domain: string): string {
  if (domain.endsWith(".myshopify.com")) return domain;
  return `${domain}.myshopify.com`;
}

function baseUrl(config: ShopifyClientConfig): string {
  return `https://${normalizeDomain(config.storeDomain)}/admin/api/${SHOPIFY_API_VERSION}`;
}

// ── Error types ───────────────────────────────────────────────────────────────

/** Thrown when Shopify credentials are not configured in the environment. */
export class ShopifyCredentialsMissingError extends Error {
  constructor() {
    super(
      "Shopify credentials are not configured. " +
        "Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN in the environment."
    );
    this.name = "ShopifyCredentialsMissingError";
  }
}

/** Thrown when the Shopify API returns a non-2xx response. */
export class ShopifyApiError extends Error {
  readonly status: number;
  readonly shopifyErrors: unknown;

  constructor(status: number, shopifyErrors: unknown, url: string) {
    super(`Shopify API error ${status} at ${url}`);
    this.name = "ShopifyApiError";
    this.status = status;
    this.shopifyErrors = shopifyErrors;
  }
}

// ── Payload / result shapes ───────────────────────────────────────────────────

/** Minimal product data sent to Shopify. */
export interface ShopifyProductPayload {
  title: string;
  sku: string;
  price: string; // string as required by Shopify API
  body_html?: string | null;
  vendor?: string | null;
  product_type?: string | null;
}

/** What we extract and persist from a Shopify product response. */
export interface ShopifyPublishResult {
  /** Shopify product GID / numeric id as string */
  shopifyProductId: string;
  /** First variant id, if present */
  shopifyVariantId: string | null;
}

// ── Remote product shape (read-side) ─────────────────────────────────────────

/** Minimal Shopify product fields returned by GET /products/{id}.json */
export interface ShopifyRemoteProduct {
  shopifyProductId: string;
  title: string;
  /** "active" | "draft" | "archived" */
  shopifyStatus: string;
  productType: string;
  vendor: string;
  firstVariantPrice: string | null;
  firstVariantSku: string | null;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

async function shopifyFetch(
  config: ShopifyClientConfig,
  method: "POST" | "PUT",
  path: string,
  body: unknown
): Promise<ShopifyPublishResult> {
  const url = `${baseUrl(config)}${path}`;

  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": config.accessToken,
    },
    body: JSON.stringify(body),
  });

  let json: {
    product?: {
      id?: number | string;
      variants?: Array<{ id?: number | string }>;
    };
    errors?: unknown;
  };
  try {
    json = (await res.json()) as typeof json;
  } catch {
    // Shopify returned a non-JSON body (e.g. HTML error page from CDN/load-balancer).
    // Classify as ShopifyApiError so routes return 502, not 500.
    throw new ShopifyApiError(res.status, "Non-JSON response from Shopify", url);
  }

  if (!res.ok) {
    throw new ShopifyApiError(res.status, json.errors ?? json, url);
  }

  const product = json.product;
  if (!product?.id) {
    throw new ShopifyApiError(res.status, "Missing product.id in response", url);
  }

  const shopifyProductId = String(product.id);
  const firstVariant = product.variants?.[0];
  const shopifyVariantId = firstVariant?.id ? String(firstVariant.id) : null;

  return { shopifyProductId, shopifyVariantId };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Create a new product on Shopify.
 * Returns the Shopify product and first variant IDs on success.
 * Throws ShopifyApiError on non-2xx response.
 */
export async function createShopifyProduct(
  config: ShopifyClientConfig,
  payload: ShopifyProductPayload
): Promise<ShopifyPublishResult> {
  return shopifyFetch(config, "POST", "/products.json", {
    product: {
      title: payload.title,
      body_html: payload.body_html ?? "",
      vendor: payload.vendor ?? "",
      product_type: payload.product_type ?? "",
      status: "active",
      variants: [
        {
          sku: payload.sku,
          price: payload.price,
          inventory_management: "shopify",
        },
      ],
    },
  });
}

/**
 * Update an existing Shopify product by its numeric Shopify product ID.
 * Returns updated Shopify product and first variant IDs.
 * Throws ShopifyApiError on non-2xx response.
 *
 * Single-variant contract: this function always sends exactly one variant.
 * Pass shopifyVariantId when known so Shopify targets the exact variant
 * by ID rather than relying on positional matching. If not provided the
 * update falls back to Shopify's default single-variant matching, which
 * is only safe when the remote product has exactly one variant.
 */
export async function updateShopifyProduct(
  config: ShopifyClientConfig,
  shopifyProductId: string,
  payload: ShopifyProductPayload,
  shopifyVariantId?: string | null
): Promise<ShopifyPublishResult> {
  return shopifyFetch(config, "PUT", `/products/${shopifyProductId}.json`, {
    product: {
      id: shopifyProductId,
      title: payload.title,
      body_html: payload.body_html ?? "",
      vendor: payload.vendor ?? "",
      product_type: payload.product_type ?? "",
      status: "active",
      variants: [
        {
          // Include the variant ID when known to explicitly target the correct
          // variant. Omitting it relies on Shopify's positional matching, which
          // is ambiguous if the product has more than one variant on the remote.
          ...(shopifyVariantId ? { id: shopifyVariantId } : {}),
          sku: payload.sku,
          price: payload.price,
        },
      ],
    },
  });
}

/**
 * Fetch a product from Shopify by its numeric Shopify product ID.
 * Read-only — does not write or audit anything.
 * Throws ShopifyApiError on non-2xx (including 404 if the product was deleted).
 */
export async function getShopifyProduct(
  config: ShopifyClientConfig,
  shopifyProductId: string
): Promise<ShopifyRemoteProduct> {
  const url = `${baseUrl(config)}/products/${shopifyProductId}.json`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": config.accessToken,
    },
  });

  let json: {
    product?: {
      id?: number | string;
      title?: string;
      status?: string;
      product_type?: string;
      vendor?: string;
      variants?: Array<{ price?: string; sku?: string }>;
    };
    errors?: unknown;
  };
  try {
    json = (await res.json()) as typeof json;
  } catch {
    // Shopify returned a non-JSON body (e.g. HTML error page from CDN/load-balancer).
    // Classify as ShopifyApiError so routes return 502, not 500.
    throw new ShopifyApiError(res.status, "Non-JSON response from Shopify", url);
  }

  if (!res.ok) {
    throw new ShopifyApiError(res.status, json.errors ?? json, url);
  }

  const product = json.product;
  if (!product?.id) {
    throw new ShopifyApiError(res.status, "Missing product in response", url);
  }

  const firstVariant = product.variants?.[0] ?? null;

  return {
    shopifyProductId: String(product.id),
    title: product.title ?? "",
    shopifyStatus: product.status ?? "",
    productType: product.product_type ?? "",
    vendor: product.vendor ?? "",
    firstVariantPrice: firstVariant?.price ?? null,
    firstVariantSku: firstVariant?.sku ?? null,
  };
}

/**
 * Format a thrown value into a stable operator-facing error message suitable
 * for WorkflowRun.errorMessage and audit log entries.
 *
 * Rules:
 *   - ShopifyApiError + object/array shopifyErrors → "<message> — <JSON>"
 *   - ShopifyApiError + string shopifyErrors        → "<message> — <string>"
 *   - ShopifyApiError + null/undefined shopifyErrors → "<message>" only
 *   - ordinary Error                                → e.message
 *   - non-Error thrown value                        → String(e)
 */
export function formatShopifyError(e: unknown): string {
  if (e instanceof ShopifyApiError) {
    const { shopifyErrors } = e;
    if (shopifyErrors == null) return e.message;
    if (typeof shopifyErrors === "string") {
      return shopifyErrors.length > 0 ? `${e.message} — ${shopifyErrors}` : e.message;
    }
    return `${e.message} — ${JSON.stringify(shopifyErrors)}`;
  }
  return e instanceof Error ? e.message : String(e);
}

/**
 * Validate that Shopify credentials are present.
 * Returns a ShopifyClientConfig or throws ShopifyCredentialsMissingError.
 */
export function requireShopifyConfig(
  storeDomain: string | undefined,
  accessToken: string | undefined
): ShopifyClientConfig {
  if (!storeDomain || !accessToken) {
    throw new ShopifyCredentialsMissingError();
  }
  return { storeDomain, accessToken };
}
