/**
 * Shopify webhook HMAC-SHA256 signature verification.
 *
 * Shopify signs the raw request body with the shared webhook secret and
 * sends the digest base64-encoded in the X-Shopify-Hmac-Sha256 header.
 *
 * Verification must operate on the raw bytes before any JSON parsing.
 * Uses crypto.timingSafeEqual to prevent timing-based attacks.
 */

import crypto from "node:crypto";

/**
 * Returns true when the provided base64 HMAC signature matches a fresh
 * digest of rawBody keyed with secret.
 *
 * Safe to call with untrusted inputs — returns false on any error.
 */
export function verifyShopifyHmac(
  secret: string,
  rawBody: Buffer,
  signature: string
): boolean {
  try {
    const digest = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("base64");

    // Pad both buffers to equal length before timingSafeEqual to avoid
    // false positives from length-based short-circuit comparisons.
    const a = Buffer.from(digest, "utf8");
    const b = Buffer.from(signature, "utf8");

    if (a.length !== b.length) {
      return false;
    }

    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
