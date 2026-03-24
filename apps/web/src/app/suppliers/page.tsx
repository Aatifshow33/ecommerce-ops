import Link from "next/link";
import { getSuppliers } from "../../lib/api";
import { CreateSupplierForm } from "../../components/suppliers/CreateSupplierForm";
import { SupplierVerificationSelect } from "../../components/suppliers/SupplierVerificationSelect";
import { SupplierSampleStatusSelect } from "../../components/suppliers/SupplierSampleStatusSelect";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const result = await getSuppliers(50);
  const suppliers = result?.items ?? [];
  const total = result?.total ?? 0;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-white">Suppliers</h1>
          {total > 0 && (
            <span className="text-sm text-[#8b8fa8]">{total} total</span>
          )}
        </div>
        <CreateSupplierForm />
      </div>

      {suppliers.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No suppliers yet. Add one above."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Supplier</th>
                <th className="pb-3 pr-6 font-medium">Family</th>
                <th className="pb-3 pr-6 font-medium">Country</th>
                <th className="pb-3 pr-6 font-medium">Verification</th>
                <th className="pb-3 pr-6 font-medium">Sample</th>
                <th className="pb-3 pr-6 font-medium">Unit Cost</th>
                <th className="pb-3 pr-6 font-medium">MOQ</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {suppliers.map((s) => (
                <tr key={s.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 text-white font-medium">
                    {s.supplierName}
                    {s.contactEmail && (
                      <p className="text-xs text-[#8b8fa8] font-normal">
                        {s.contactEmail}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-6 text-xs">{s.productFamily}</td>
                  <td className="py-3 pr-6 text-xs uppercase">{s.country}</td>
                  <td className="py-3 pr-6">
                    <SupplierVerificationSelect
                      supplierId={s.id}
                      initialStatus={s.verificationStatus}
                    />
                  </td>
                  <td className="py-3 pr-6">
                    <SupplierSampleStatusSelect
                      supplierId={s.id}
                      initialStatus={s.sampleStatus}
                    />
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono">
                    {s.unitCost !== null ? `$${Number(s.unitCost).toFixed(2)}` : "—"}
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono">
                    {s.moq !== null ? s.moq.toLocaleString() : "—"}
                  </td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=supplier&entityId=${s.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for ${s.supplierName}`}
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
