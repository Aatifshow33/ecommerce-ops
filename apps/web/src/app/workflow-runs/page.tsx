import Link from "next/link";
import { getWorkflowRuns } from "../../lib/api";

export const dynamic = "force-dynamic";

const STATUS_COLORS: Record<string, string> = {
  running:   "text-blue-400",
  completed: "text-green-400",
  failed:    "text-red-400",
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

export default async function WorkflowRunsPage({
  searchParams,
}: {
  searchParams: { workflowName?: string; status?: string };
}) {
  const { workflowName, status } = searchParams;
  const isFiltered = Boolean(workflowName ?? status);

  const result = await getWorkflowRuns(50, {
    ...(workflowName && { workflowName }),
    ...(status && { status }),
  });
  const runs = result?.items ?? [];
  const total = result?.total ?? 0;

  const running  = runs.filter((r) => r.status === "running").length;
  const failed   = runs.filter((r) => r.status === "failed").length;

  const publishRuns      = runs.filter((r) => r.workflowName === "product-publish");
  const publishCompleted = publishRuns.filter((r) => r.status === "completed").length;
  const publishFailed    = publishRuns.filter((r) => r.status === "failed").length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-baseline gap-3">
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

        {/* Active filter banner */}
        {isFiltered ? (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="rounded bg-indigo-900/40 px-2 py-0.5 text-indigo-300">
              filtered
            </span>
            {workflowName && (
              <span className="font-mono text-[#c9cdd9]">{workflowName}</span>
            )}
            {status && (
              <span className={STATUS_COLORS[status] ?? "text-[#8b8fa8]"}>
                {status}
              </span>
            )}
            <Link
              href="/workflow-runs"
              className="ml-1 text-[#555a75] hover:text-[#8b8fa8]"
            >
              clear ×
            </Link>
          </div>
        ) : (
          publishRuns.length > 0 && (
            <div className="mt-1 flex items-center gap-2 text-xs text-[#8b8fa8]">
              <span className="text-indigo-400">Shopify publish:</span>
              {publishCompleted > 0 && (
                <span className="text-green-400">{publishCompleted} succeeded</span>
              )}
              {publishCompleted > 0 && publishFailed > 0 && <span>·</span>}
              {publishFailed > 0 && (
                <span className="text-red-400">{publishFailed} failed</span>
              )}
            </div>
          )
        )}
      </div>

      {runs.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : isFiltered
            ? "No workflow runs match this filter."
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
              {runs.map((r) => {
                const isPublish =
                  r.workflowName === "product-publish" ||
                  r.workflowName === "product-resync";
                return (
                  <tr key={r.id} className="text-[#c9cdd9]">
                    <td className="py-3 pr-6 font-mono text-xs">
                      {/* Workflow name is a filter link */}
                      <Link
                        href={`/workflow-runs?workflowName=${encodeURIComponent(r.workflowName)}`}
                        className={`hover:underline ${isPublish ? "text-indigo-400" : "text-white"}`}
                      >
                        {r.workflowName}
                      </Link>
                    </td>
                    <td className="py-3 pr-6 text-xs capitalize">{r.triggerType}</td>
                    <td className="py-3 pr-6 text-xs text-[#8b8fa8] max-w-[160px]">
                      {r.triggerRef ? (
                        <span className="flex flex-col">
                          {isPublish && (
                            <span className="text-[9px] text-indigo-400/70">product</span>
                          )}
                          <span className="font-mono truncate">{r.triggerRef}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td
                      className={`py-3 pr-6 text-xs font-medium capitalize ${STATUS_COLORS[r.status] ?? "text-[#8b8fa8]"}`}
                    >
                      {/* Status is a filter link */}
                      <Link
                        href={`/workflow-runs?status=${r.status}`}
                        className="hover:underline"
                      >
                        {r.status}
                      </Link>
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
