import Link from "next/link";
import { getAuditLogs } from "../../lib/api";

export const dynamic = "force-dynamic";

const ACTION_COLORS: Record<string, string> = {
  create:  "text-green-400",
  update:  "text-indigo-400",
  delete:  "text-red-400",
  approve: "text-emerald-400",
  reject:  "text-orange-400",
  trigger: "text-purple-400",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Render the top 4 key:value pairs from a JSON blob compactly. */
function JsonSummary({ json }: { json: Record<string, unknown> | null }) {
  if (!json) return <span className="text-[#555a75]">—</span>;
  const entries = Object.entries(json).slice(0, 4);
  return (
    <span className="flex flex-col gap-px">
      {entries.map(([k, v]) => (
        <span key={k} className="text-[10px]">
          <span className="text-[#555a75]">{k}:</span>{" "}
          <span className="text-[#8b8fa8]">
            {v === null ? "null" : String(v)}
          </span>
        </span>
      ))}
      {Object.keys(json).length > 4 && (
        <span className="text-[10px] text-[#555a75] italic">
          +{Object.keys(json).length - 4} more
        </span>
      )}
    </span>
  );
}

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: { entityType?: string; entityId?: string; action?: string };
}) {
  const { entityType, entityId, action } = searchParams;
  const isFiltered = Boolean(entityType ?? entityId ?? action);

  const result = await getAuditLogs(100, {
    ...(entityType && { entityType }),
    ...(entityId && { entityId }),
    ...(action && { action }),
  });
  const logs = result?.items ?? [];
  const total = result?.total ?? 0;

  // Breakdown by entity type — only shown on unfiltered view
  const byEntity: Record<string, number> = {};
  if (!isFiltered) {
    for (const log of logs) {
      byEntity[log.entityType] = (byEntity[log.entityType] ?? 0) + 1;
    }
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-semibold text-white">Audit Log</h1>
          {total > 0 && (
            <span className="text-sm text-[#8b8fa8]">{total} entries</span>
          )}
        </div>

        {/* Active filter banner */}
        {isFiltered ? (
          <div className="mt-2 flex items-center gap-2 text-xs">
            <span className="rounded bg-indigo-900/40 px-2 py-0.5 text-indigo-300">
              filtered
            </span>
            {entityType && (
              <span className="text-[#c9cdd9]">{entityType}</span>
            )}
            {entityId && (
              <span
                className="font-mono text-[#8b8fa8]"
                title={entityId}
              >
                {entityId.slice(0, 8)}…
              </span>
            )}
            {action && (
              <span className={ACTION_COLORS[action] ?? "text-[#8b8fa8]"}>
                {action}
              </span>
            )}
            <Link
              href="/audit-logs"
              className="ml-1 text-[#555a75] hover:text-[#8b8fa8]"
            >
              clear ×
            </Link>
          </div>
        ) : (
          Object.keys(byEntity).length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#8b8fa8]">
              {Object.entries(byEntity)
                .sort((a, b) => b[1] - a[1])
                .map(([type, count]) => (
                  <span key={type}>
                    <span className="text-[#c9cdd9]">{type}</span>
                    <span className="ml-1 text-[#555a75]">({count})</span>
                  </span>
                ))}
            </div>
          )
        )}
      </div>

      {logs.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : isFiltered
            ? "No audit entries match this filter."
            : "No audit entries yet."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-4 font-medium">Time</th>
                <th className="pb-3 pr-4 font-medium">Entity</th>
                <th className="pb-3 pr-4 font-medium">ID</th>
                <th className="pb-3 pr-4 font-medium">Action</th>
                <th className="pb-3 pr-4 font-medium">Actor</th>
                <th className="pb-3 pr-4 font-medium">Ref</th>
                <th className="pb-3 pr-4 font-medium">Before</th>
                <th className="pb-3 font-medium">After</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {logs.map((log) => (
                <tr key={log.id} className="align-top text-[#c9cdd9]">
                  <td className="py-3 pr-4 text-xs text-[#8b8fa8] whitespace-nowrap">
                    {formatDate(log.createdAt)}
                  </td>
                  <td className="py-3 pr-4 text-xs capitalize">
                    {log.entityType}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[#8b8fa8]">
                    {/* Link to filtered view for this specific entity */}
                    <Link
                      href={`/audit-logs?entityType=${log.entityType}&entityId=${log.entityId}`}
                      className="hover:text-indigo-400"
                      title={log.entityId}
                    >
                      {log.entityId.slice(0, 8)}…
                    </Link>
                  </td>
                  <td className={`py-3 pr-4 text-xs font-medium capitalize ${ACTION_COLORS[log.action] ?? "text-[#8b8fa8]"}`}>
                    {log.action}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#8b8fa8] capitalize">
                    {log.actorType}
                  </td>
                  <td className="py-3 pr-4 text-xs text-[#8b8fa8]">
                    {log.actorRef ?? "—"}
                  </td>
                  <td className="py-3 pr-4">
                    <JsonSummary json={log.beforeJson} />
                  </td>
                  <td className="py-3">
                    <JsonSummary json={log.afterJson} />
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
