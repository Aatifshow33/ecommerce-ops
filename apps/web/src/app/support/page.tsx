import Link from "next/link";
import { getTickets } from "../../lib/api";
import { ResolveTicketForm } from "../../components/tickets/ResolveTicketForm";
import { TicketSentimentSelect } from "../../components/tickets/TicketSentimentSelect";

export const dynamic = "force-dynamic";

function formatIssueType(t: string): string {
  return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default async function SupportPage() {
  const result = await getTickets(40);
  const tickets = result?.items ?? [];
  const total = result?.total ?? 0;

  const open = tickets.filter((t) => t.resolvedAt === null).length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-xl font-semibold text-white">Support</h1>
        {total > 0 && (
          <span className="text-sm text-[#8b8fa8]">
            {open} open · {total} total
          </span>
        )}
      </div>

      {/* Table / empty state */}
      {tickets.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No tickets found."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Customer</th>
                <th className="pb-3 pr-6 font-medium">Issue</th>
                <th className="pb-3 pr-6 font-medium">Source</th>
                <th className="pb-3 pr-6 font-medium">Order</th>
                <th className="pb-3 pr-6 font-medium">Sentiment</th>
                <th className="pb-3 pr-6 font-medium">Created</th>
                <th className="pb-3 pr-6 font-medium">Action</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {tickets.map((t) => (
                <tr key={t.id} className="align-top text-[#c9cdd9]">
                  <td className="py-3 pr-6 text-white text-xs">
                    {t.customer?.email ?? "—"}
                  </td>
                  <td className="py-3 pr-6 text-xs">
                    {formatIssueType(t.issueType)}
                  </td>
                  <td className="py-3 pr-6 text-xs capitalize">{t.source}</td>
                  <td className="py-3 pr-6 font-mono text-xs">
                    {t.order?.orderNumber ?? "—"}
                  </td>
                  <td className="py-3 pr-6">
                    {t.resolvedAt !== null ? (
                      <span className={`text-xs capitalize ${t.sentiment === "positive" ? "text-green-400" : t.sentiment === "negative" ? "text-red-400" : "text-[#8b8fa8]"}`}>
                        {t.sentiment ?? "—"}
                      </span>
                    ) : (
                      <TicketSentimentSelect
                        ticketId={t.id}
                        initialSentiment={t.sentiment}
                      />
                    )}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {formatDate(t.createdAt)}
                  </td>
                  <td className="py-3 pr-6">
                    {t.resolvedAt !== null ? (
                      <span className="text-xs text-[#8b8fa8]">Resolved</span>
                    ) : (
                      <ResolveTicketForm ticketId={t.id} />
                    )}
                  </td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=ticket&entityId=${t.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for ticket`}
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
