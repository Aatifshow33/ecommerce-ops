import { fetchCount } from "../lib/api";

export const dynamic = "force-dynamic";

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub: string;
}) {
  return (
    <div className="rounded-lg border border-[#1e2130] bg-[#1a1e2e] p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-[#8b8fa8]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
      <p className="mt-1 text-xs text-[#8b8fa8]">{sub}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const [totalOrders, openTickets, workflowRuns, marginAlerts, failedRuns, runningRuns] =
    await Promise.all([
      fetchCount("/api/orders"),
      fetchCount("/api/tickets", { resolvedOnly: "false" }),
      fetchCount("/api/workflows/runs"),
      fetchCount("/api/products", { lowMarginOnly: "true" }),
      fetchCount("/api/workflows/runs", { status: "failed" }),
      fetchCount("/api/workflows/runs", { status: "running" }),
    ]);

  const fmt = (n: number | null) => (n !== null ? String(n) : "—");

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-[#8b8fa8]">
          Ecommerce operations overview
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Orders"
          value={fmt(totalOrders)}
          sub={totalOrders !== null ? "from API" : "API unavailable"}
        />
        <StatCard
          label="Open Tickets"
          value={fmt(openTickets)}
          sub={openTickets !== null ? "unresolved" : "API unavailable"}
        />
        <StatCard
          label="Workflow Runs"
          value={fmt(workflowRuns)}
          sub={
            workflowRuns === null
              ? "API unavailable"
              : [
                  failedRuns && failedRuns > 0 ? `${failedRuns} failed` : null,
                  runningRuns && runningRuns > 0 ? `${runningRuns} running` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "all time"
          }
        />
        <StatCard
          label="Margin Alerts"
          value={fmt(marginAlerts)}
          sub={marginAlerts !== null ? "low or missing margin" : "API unavailable"}
        />
      </div>
    </div>
  );
}
