import { getCandidates } from "../../lib/api";

export const dynamic = "force-dynamic";

export default async function CandidatesPage() {
  const result = await getCandidates(20);
  const candidates = result?.items ?? [];
  const total = result?.total ?? 0;

  return (
    <div className="p-8">
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-xl font-semibold text-white">Candidates</h1>
        {total > 0 && (
          <span className="text-sm text-[#8b8fa8]">{total} total</span>
        )}
      </div>

      {candidates.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null ? "API unavailable — start the API server." : "No candidates found."}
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
                <th className="pb-3 font-medium">Source</th>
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
                    <span className="inline-block rounded-full bg-[#2a2d3e] px-2 py-0.5 text-xs capitalize">
                      {c.status}
                    </span>
                  </td>
                  <td className="py-3 pr-6">
                    {c.overallScore != null
                      ? c.overallScore.toFixed(1)
                      : "—"}
                  </td>
                  <td className="py-3">{c.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
