import Link from "next/link";
import { getCreatives, getProducts } from "../../lib/api";
import { CreateCreativeForm } from "../../components/creatives/CreateCreativeForm";
import { CreativeStatusSelect } from "../../components/creatives/CreativeStatusSelect";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  draft: "text-[#8b8fa8]",
  review: "text-yellow-400",
  approved: "text-blue-400",
  live: "text-green-400",
  paused: "text-orange-400",
  archived: "text-[#555a75]",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default async function CreativesPage() {
  const [creativesResult, productsResult] = await Promise.all([
    getCreatives(50),
    getProducts(100),
  ]);

  const creatives = creativesResult?.items ?? [];
  const total = creativesResult?.total ?? 0;

  const products = (productsResult?.items ?? []).map((p) => ({
    id: p.id,
    sku: p.sku,
    title: p.title,
  }));

  const live = creatives.filter((c) => c.status === "live").length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-white">Creatives</h1>
          {total > 0 && (
            <span className="text-sm text-[#8b8fa8]">
              {live > 0 && <span className="text-green-400">{live} live · </span>}
              {total} total
            </span>
          )}
        </div>
        <CreateCreativeForm products={products} />
      </div>

      {creatives.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {creativesResult === null
            ? "API unavailable — start the API server."
            : "No creative assets yet. Add one above."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Product</th>
                <th className="pb-3 pr-6 font-medium">Format</th>
                <th className="pb-3 pr-6 font-medium">Angle</th>
                <th className="pb-3 pr-6 font-medium">Hook</th>
                <th className="pb-3 pr-6 font-medium">Status</th>
                <th className="pb-3 pr-6 font-medium">CTR</th>
                <th className="pb-3 pr-6 font-medium">ROAS</th>
                <th className="pb-3 pr-6 font-medium">Created</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {creatives.map((c) => (
                <tr key={c.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 text-xs text-white">
                    {c.product ? (
                      <>
                        <span className="font-mono">{c.product.sku}</span>
                        <p className="text-[#8b8fa8] font-normal">{c.product.title}</p>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="py-3 pr-6 text-xs capitalize">{c.format}</td>
                  <td className="py-3 pr-6 text-xs capitalize">
                    {c.angle ? c.angle.replace(/_/g, " ") : "—"}
                  </td>
                  <td className="py-3 pr-6 text-xs max-w-[160px] truncate">
                    {c.hook ?? "—"}
                  </td>
                  <td className="py-3 pr-6">
                    <CreativeStatusSelect
                      creativeId={c.id}
                      initialStatus={c.status}
                    />
                  </td>
                  <td className="py-3 pr-6 font-mono text-xs">
                    {c.ctr != null ? `${(c.ctr * 100).toFixed(2)}%` : "—"}
                  </td>
                  <td className="py-3 pr-6 font-mono text-xs">
                    {c.roas != null ? c.roas.toFixed(2) : "—"}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {formatDate(c.createdAt)}
                  </td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=creative_asset&entityId=${c.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for this creative`}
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
