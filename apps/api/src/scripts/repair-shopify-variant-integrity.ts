/**
 * Repair script — Phase 42.
 *
 * Repairs Shopify-linked products missing local variant persistence by
 * running each one through the existing resyncProduct service path.
 * Repair goes through the full hardened contract: WorkflowRun, audit
 * logs, explicit variant targeting, ProductVariant upsert on success.
 *
 * Dry-run by default — pass --apply to mutate anything.
 *
 * Usage:
 *   pnpm --filter api repair:shopify-variant-integrity          # dry-run
 *   pnpm --filter api repair:shopify-variant-integrity -- --apply  # apply
 *
 * Dry-run requires only DATABASE_URL.
 * Apply mode additionally requires SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN.
 */

import { PrismaClient } from "@prisma/client";
import {
  resyncProduct,
} from "../lib/services/publish-service.js";
import {
  requireShopifyConfig,
  formatShopifyError,
} from "../lib/services/shopify-client.js";

const prisma = new PrismaClient({ log: ["warn", "error"] });

const isDryRun = !process.argv.includes("--apply");

// ── Debt detection (same logic as audit-shopify-variant-integrity) ────────────

type DebtProduct = {
  id: string;
  sku: string;
  title: string;
  shopifyProductId: string;
  issue: "no_variant_row" | "missing_shopify_variant_id";
};

async function findDebtProducts(): Promise<DebtProduct[]> {
  const products = await prisma.product.findMany({
    where: { shopifyProductId: { not: null } },
    select: {
      id: true,
      sku: true,
      title: true,
      shopifyProductId: true,
      variants: {
        select: { sku: true, shopifyVariantId: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const debt: DebtProduct[] = [];

  for (const p of products) {
    const matchingVariant = p.variants.find((v) => v.sku === p.sku);

    if (!matchingVariant) {
      debt.push({
        id: p.id,
        sku: p.sku,
        title: p.title,
        shopifyProductId: p.shopifyProductId!,
        issue: "no_variant_row",
      });
    } else if (!matchingVariant.shopifyVariantId) {
      debt.push({
        id: p.id,
        sku: p.sku,
        title: p.title,
        shopifyProductId: p.shopifyProductId!,
        issue: "missing_shopify_variant_id",
      });
    }
  }

  return debt;
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const debt = await findDebtProducts();

  console.log(`\nShopify variant integrity repair`);
  console.log(`=================================`);
  console.log(
    `Mode          : ${isDryRun ? "DRY-RUN (pass -- --apply to mutate)" : "APPLY"}`
  );
  console.log(`Debt found    : ${debt.length} product(s)\n`);

  if (debt.length === 0) {
    console.log(`✓ No integrity debt found. Nothing to repair.\n`);
    return;
  }

  // ── Dry-run: list candidates only ─────────────────────────────────────────
  if (isDryRun) {
    console.log(`Products that would be repaired:\n`);
    for (const p of debt) {
      console.log(`  Product ID        : ${p.id}`);
      console.log(`  SKU               : ${p.sku}`);
      console.log(`  Title             : ${p.title}`);
      console.log(`  Shopify Product ID: ${p.shopifyProductId}`);
      console.log(`  Issue             : ${p.issue}`);
      console.log(`  Action            : would run resyncProduct`);
      console.log(``);
    }
    return;
  }

  // ── Apply mode: validate Shopify credentials first ─────────────────────────
  let shopifyConfig;
  try {
    shopifyConfig = requireShopifyConfig(
      process.env["SHOPIFY_STORE_DOMAIN"],
      process.env["SHOPIFY_ACCESS_TOKEN"]
    );
  } catch {
    console.error(`✗ Shopify credentials are not set.`);
    console.error(
      `  Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN before running --apply.\n`
    );
    process.exit(1);
  }

  // ── Sequential repair — each product runs through full resync path ─────────
  let repaired = 0;
  let failed = 0;

  for (const p of debt) {
    process.stdout.write(`  [${p.sku}] resyncing... `);
    try {
      await resyncProduct(prisma, p.id, shopifyConfig);
      console.log(`✓ repaired`);
      repaired++;
    } catch (e) {
      console.log(`✗ failed: ${formatShopifyError(e)}`);
      failed++;
    }
  }

  console.log(
    `\nSummary: ${repaired} repaired, ${failed} failed.\n`
  );

  if (failed > 0) process.exit(1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
