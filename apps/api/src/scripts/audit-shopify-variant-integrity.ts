/**
 * Read-only audit script — Phase 41.
 *
 * Lists every Shopify-linked product that is missing local variant persistence:
 *   - shopifyProductId is set (product was published to Shopify)
 *   - but no ProductVariant row exists for the product's SKU, OR
 *   - a ProductVariant row exists but shopifyVariantId is null
 *
 * These products will fall back to positional variant matching on the next
 * resync. Running a publish or resync on each one self-heals it (Phase 38+).
 *
 * Usage:
 *   pnpm --filter api audit:shopify-variant-integrity
 *
 * Requires only DATABASE_URL — no Shopify credentials needed.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({ log: ["warn", "error"] });

async function main(): Promise<void> {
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

  type Row = {
    productId: string;
    sku: string;
    title: string;
    shopifyProductId: string;
    issue: "no_variant_row" | "missing_shopify_variant_id";
  };

  const debt: Row[] = [];

  for (const p of products) {
    const matchingVariant = p.variants.find((v) => v.sku === p.sku);

    if (!matchingVariant) {
      debt.push({
        productId: p.id,
        sku: p.sku,
        title: p.title,
        shopifyProductId: p.shopifyProductId!,
        issue: "no_variant_row",
      });
    } else if (!matchingVariant.shopifyVariantId) {
      debt.push({
        productId: p.id,
        sku: p.sku,
        title: p.title,
        shopifyProductId: p.shopifyProductId!,
        issue: "missing_shopify_variant_id",
      });
    }
  }

  const total = products.length;
  const clean = total - debt.length;

  console.log(`\nShopify variant integrity audit`);
  console.log(`================================`);
  console.log(`Shopify-linked products total : ${total}`);
  console.log(`Clean (variant row + ID set)  : ${clean}`);
  console.log(`Legacy debt (need resync)     : ${debt.length}`);

  if (debt.length === 0) {
    console.log(`\n✓ No integrity debt found.\n`);
    return;
  }

  console.log(`\nProducts requiring a publish/resync touch:\n`);
  for (const row of debt) {
    console.log(`  Product ID        : ${row.productId}`);
    console.log(`  SKU               : ${row.sku}`);
    console.log(`  Title             : ${row.title}`);
    console.log(`  Shopify Product ID: ${row.shopifyProductId}`);
    console.log(`  Issue             : ${row.issue}`);
    console.log(``);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
