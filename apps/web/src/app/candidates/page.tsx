import Link from "next/link";
import { getCandidates } from "../../lib/api";
import { CreateCandidateForm } from "../../components/candidates/CreateCandidateForm";
import { CandidateStatusSelect } from "../../components/candidates/CandidateStatusSelect";

export const dynamic = "force-dynamic";

export default async function CandidatesPage() {
  const result = await getCandidates(50);
  const candidates = result?.items ?? [];
  const total = result?.total ?? 0;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-white">Candidates</h1>
          {total > 0 && (
            <span className="text-sm text-[#8b8fa8]">{total} total</span>
          )}
        </div>
        <CreateCandidateForm />
      </div>

      {/* Table / empty state */}
      {candidates.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No candidates yet — add one above."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Name</th>
                <th className="pb-3 pr-6 font-medium">Family</th>
                <th className="pb-3 pr-6 font-medium">Status</th>
                <th className="pb-3 pr-6 font-medium">Score</th>
                <th className="pb-3 pr-6 font-medium">Source</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {candidates.map((c) => (
                <tr key={c.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 font-medium text-white">
                    {c.normalizedName}
                  </td>
                  <td className="py-3 pr-6">{c.productFamily}</td>
                  <td className="py-3 pr-6">
                    <CandidateStatusSelect
                      id={c.id}
                      currentStatus={c.status}
                    />
                  </td>
                  <td className="py-3 pr-6">
                    {c.overallScore != null
                      ? c.overallScore.toFixed(1)
                      : "—"}
                  </td>
                  <td className="py-3 pr-6">{c.source}</td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=product_candidate&entityId=${c.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for ${c.normalizedName}`}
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
