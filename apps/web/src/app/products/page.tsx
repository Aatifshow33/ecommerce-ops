import Link from "next/link";
import { getProducts } from "../../lib/api";
import { LOW_MARGIN_THRESHOLD } from "@ecommerce-ops/shared";
import { CreateProductForm } from "../../components/products/CreateProductForm";
import { ProductStatusSelect } from "../../components/products/ProductStatusSelect";
import { ProductPublishButton } from "../../components/products/ProductPublishButton";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  const result = await getProducts(50);
  const products = result?.items ?? [];
  const total = result?.total ?? 0;

  const lowMargin = products.filter(
    (p) => p.grossMarginTarget === null || p.grossMarginTarget < LOW_MARGIN_THRESHOLD
  ).length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-white">Products</h1>
          {total > 0 && (
            <span className="text-sm text-[#8b8fa8]">
              {lowMargin > 0 && (
                <span className="text-orange-400">{lowMargin} low margin · </span>
              )}
              {total} total
            </span>
          )}
        </div>
        <CreateProductForm />
      </div>

      {/* Table / empty state */}
      {products.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No products yet — add one above."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">SKU</th>
                <th className="pb-3 pr-6 font-medium">Title</th>
                <th className="pb-3 pr-6 font-medium">Status</th>
                <th className="pb-3 pr-6 font-medium">Price</th>
                <th className="pb-3 pr-6 font-medium">Margin</th>
                <th className="pb-3 pr-6 font-medium">Supplier</th>
                <th className="pb-3 pr-6 font-medium">Shopify</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {products.map((p) => (
                <tr key={p.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 font-mono text-xs">{p.sku}</td>
                  <td className="py-3 pr-6 font-medium text-white">
                    {p.title}
                  </td>
                  <td className="py-3 pr-6">
                    <ProductStatusSelect
                      id={p.id}
                      currentStatus={p.status}
                    />
                  </td>
                  <td className="py-3 pr-6">
                    {p.targetPrice != null ? `$${p.targetPrice}` : "—"}
                  </td>
                  <td className="py-3 pr-6">
                    {p.grossMarginTarget != null ? (
                      <span
                        className={
                          p.grossMarginTarget < LOW_MARGIN_THRESHOLD
                            ? "font-medium text-orange-400"
                            : "text-[#c9cdd9]"
                        }
                      >
                        {(p.grossMarginTarget * 100).toFixed(1)}%
                        {p.grossMarginTarget < LOW_MARGIN_THRESHOLD && (
                          <span className="ml-1 rounded bg-orange-900/40 px-1 py-0.5 text-[10px] text-orange-400">
                            low
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="text-[#555a75]">—</span>
                    )}
                  </td>
                  <td className="py-3 pr-6">
                    {p.supplier?.supplierName ?? "—"}
                  </td>
                  <td className="py-3 pr-6">
                    <ProductPublishButton
                      productId={p.id}
                      productStatus={p.status}
                      targetPrice={p.targetPrice}
                      shopifyProductId={p.shopifyProductId}
                      lastPublishRun={p.lastPublishRun}
                      lastSuccessfulPublishAt={p.lastSuccessfulPublishAt}
                      shopifyDrifted={p.shopifyDrifted}
                      shopifyVariantIntegrity={p.shopifyVariantIntegrity}
                    />
                  </td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=product&entityId=${p.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for ${p.sku}`}
                    >
                      history
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
