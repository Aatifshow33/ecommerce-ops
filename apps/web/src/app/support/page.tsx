import { getTickets } from "../../lib/api";
import { ResolveTicketForm } from "../../components/tickets/ResolveTicketForm";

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
                <th className="pb-3 pr-6 font-medium">Created</th>
                <th className="pb-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {tickets.map((t) => (
                <tr key={t.id} className="align-top text-[#c9cdd9]">
                  <td className="py-3 pr-6 text-white">
                    {t.customer?.email ?? "—"}
                  </td>
                  <td className="py-3 pr-6">
                    {formatIssueType(t.issueType)}
                  </td>
                  <td className="py-3 pr-6 capitalize">{t.source}</td>
                  <td className="py-3 pr-6 font-mono text-xs">
                    {t.order?.orderNumber ?? "—"}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {formatDate(t.createdAt)}
                  </td>
                  <td className="py-3">
                    {t.resolvedAt !== null ? (
                      <span className="text-xs text-[#8b8fa8]">Resolved</span>
                    ) : (
                      <ResolveTicketForm ticketId={t.id} />
                    )}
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
