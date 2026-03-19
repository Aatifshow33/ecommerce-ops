"use client";

import { usePathname } from "next/navigation";

const PAGE_LABELS: Record<string, string> = {
  "/": "Dashboard",
  "/candidates": "Candidates",
  "/suppliers": "Suppliers",
  "/products": "Products",
  "/orders": "Orders",
  "/margins": "Margins",
  "/creatives": "Creatives",
  "/support": "Support",
  "/alerts": "Alerts",
  "/workflow-runs": "Workflow Runs",
};

export function Topbar() {
  const pathname = usePathname();
  const label = PAGE_LABELS[pathname] ?? "Dashboard";

  return (
    <header className="flex h-14 items-center justify-between border-b border-[#1e2130] bg-[#0f1117] px-6">
      <h2 className="text-sm font-medium text-[#e2e4f0]">{label}</h2>
      <div className="flex items-center gap-3">
        <div className="h-7 w-7 rounded-full bg-indigo-600 text-center text-xs leading-7 text-white">
          A
        </div>
      </div>
    </header>
  );
}
