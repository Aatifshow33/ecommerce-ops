/**
 * Shopify variant-integrity classification — Phase 44.
 *
 * Single owner for the classification that determines whether a
 * Shopify-linked product has a properly persisted local variant row.
 *
 * Used by:
 *   - audit-shopify-variant-integrity script (Phase 41)
 *   - repair-shopify-variant-integrity script (Phase 42)
 *   - product list API enrichment (Phase 43)
 */

import { type ShopifyVariantIntegrity } from "@ecommerce-ops/shared";
export type { ShopifyVariantIntegrity };

/**
 * Classify whether a Shopify-linked product has complete local variant persistence.
 *
 * @param shopifyProductId - the product's Shopify product ID (null/undefined = not linked)
 * @param variants         - the product's local variant rows (sku + shopifyVariantId)
 * @param productSku       - the product's own SKU used to find the matching variant row
 * @returns
 *   null                         - product is not Shopify-linked (not applicable)
 *   "ok"                         - matching variant row exists with shopifyVariantId set
 *   "no_variant_row"             - no variant row matches productSku
 *   "missing_shopify_variant_id" - variant row exists but shopifyVariantId is null/undefined
 */
export function classifyShopifyVariantIntegrity(
  shopifyProductId: string | null | undefined,
  variants: ReadonlyArray<{ sku: string; shopifyVariantId?: string | null }>,
  productSku: string
): ShopifyVariantIntegrity {
  if (!shopifyProductId) return null;
  const match = variants.find((v) => v.sku === productSku);
  if (!match) return "no_variant_row";
  if (!match.shopifyVariantId) return "missing_shopify_variant_id";
  return "ok";
}
