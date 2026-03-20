import { getWorkflowRuns } from "../../lib/api";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  running: "text-blue-400",
  completed: "text-green-400",
  failed: "text-red-400",
  cancelled: "text-[#8b8fa8]",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function WorkflowRunsPage() {
  const result = await getWorkflowRuns(50);
  const runs = result?.items ?? [];
  const total = result?.total ?? 0;

  const running = runs.filter((r) => r.status === "running").length;
  const failed = runs.filter((r) => r.status === "failed").length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-xl font-semibold text-white">Workflow Runs</h1>
        {total > 0 && (
          <span className="text-sm text-[#8b8fa8]">
            {running > 0 && (
              <span className="text-blue-400">{running} running · </span>
            )}
            {failed > 0 && (
              <span className="text-red-400">{failed} failed · </span>
            )}
            {total} total
          </span>
        )}
      </div>

      {runs.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No workflow runs yet."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Workflow</th>
                <th className="pb-3 pr-6 font-medium">Trigger</th>
                <th className="pb-3 pr-6 font-medium">Ref</th>
                <th className="pb-3 pr-6 font-medium">Status</th>
                <th className="pb-3 pr-6 font-medium">Started</th>
                <th className="pb-3 pr-6 font-medium">Completed</th>
                <th className="pb-3 font-medium">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {runs.map((r) => (
                <tr key={r.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 font-mono text-xs text-white">
                    {r.workflowName}
                  </td>
                  <td className="py-3 pr-6 text-xs capitalize">{r.triggerType}</td>
                  <td className="py-3 pr-6 font-mono text-xs text-[#8b8fa8] max-w-[120px] truncate">
                    {r.triggerRef ?? "—"}
                  </td>
                  <td
                    className={`py-3 pr-6 text-xs font-medium capitalize ${STATUS_COLORS[r.status] ?? "text-[#8b8fa8]"}`}
                  >
                    {r.status}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {formatDate(r.startedAt ?? r.createdAt)}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {formatDate(r.completedAt)}
                  </td>
                  <td className="py-3 text-xs text-red-400 max-w-xs truncate">
                    {r.errorMessage ?? "—"}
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
