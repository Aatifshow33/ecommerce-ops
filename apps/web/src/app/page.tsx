export default function DashboardPage() {
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-xl font-semibold text-white">Dashboard</h1>
        <p className="mt-1 text-sm text-[#8b8fa8]">
          Ecommerce operations overview
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAT_CARDS.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-[#1e2130] bg-[#1a1e2e] p-5"
          >
            <p className="text-xs font-medium uppercase tracking-wider text-[#8b8fa8]">
              {card.label}
            </p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-[#8b8fa8]">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-lg border border-[#1e2130] bg-[#1a1e2e] p-6">
        <p className="text-sm text-[#8b8fa8]">
          Phase 1 scaffold — connect data sources in Phase 2.
        </p>
      </div>
    </div>
  );
}

const STAT_CARDS = [
  { label: "Active Orders", value: "—", sub: "No data yet" },
  { label: "Open Tickets", value: "—", sub: "No data yet" },
  { label: "Workflow Runs", value: "—", sub: "No data yet" },
  { label: "Margin Alerts", value: "—", sub: "No data yet" },
];
