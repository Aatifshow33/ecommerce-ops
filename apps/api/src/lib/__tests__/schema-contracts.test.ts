/**
 * Contract tests: product schema identity-field exclusion — Phase 31.
 *
 * Proves that CreateProductSchema and UpdateProductSchema cannot pass
 * shopifyProductId through the validated input path.
 *
 * These schemas are the first layer of defense at the API boundary.
 * If shopifyProductId is not in the schema, it cannot reach the service
 * layer via the generic create/update path regardless of what a caller sends.
 */
import assert from "node:assert/strict";
import { CreateProductSchema, UpdateProductSchema } from "@ecommerce-ops/shared";

// ── CreateProductSchema ────────────────────────────────────────────────────────

// 1. Parsed output must not include shopifyProductId even if caller sends it
{
  const result = CreateProductSchema.safeParse({
    sku: "TEST-001",
    title: "Test Product",
    shopifyProductId: "9433863389439",
  });
  assert(result.success, "CreateProductSchema should accept a valid create body");
  assert(
    !("shopifyProductId" in result.data),
    "shopifyProductId must not appear in CreateProductSchema parsed output"
  );
}

// 2. Strict parse must reject bodies that include shopifyProductId
{
  const result = CreateProductSchema.strict().safeParse({
    sku: "TEST-001",
    title: "Test Product",
    shopifyProductId: "9433863389439",
  });
  assert(
    !result.success,
    "CreateProductSchema.strict() must reject bodies containing shopifyProductId"
  );
}

// ── UpdateProductSchema ────────────────────────────────────────────────────────

// 3. Parsed output must not include shopifyProductId even if caller sends it
{
  const result = UpdateProductSchema.safeParse({
    title: "Updated Title",
    shopifyProductId: "9433863389439",
  });
  assert(result.success, "UpdateProductSchema should accept a valid update body");
  assert(
    !("shopifyProductId" in result.data),
    "shopifyProductId must not appear in UpdateProductSchema parsed output"
  );
}

// 4. Strict parse must reject bodies that include shopifyProductId
{
  const result = UpdateProductSchema.strict().safeParse({
    title: "Updated Title",
    shopifyProductId: "9433863389439",
  });
  assert(
    !result.success,
    "UpdateProductSchema.strict() must reject bodies containing shopifyProductId"
  );
}

console.log("✓ schema-contracts: 4/4 assertions passed");
