"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Users,
  Truck,
  Package,
  ShoppingCart,
  TrendingUp,
  Image,
  Headphones,
  Bell,
  Workflow,
  Zap,
  ClipboardList,
} from "lucide-react";
import { clsx } from "clsx";

const NAV_ITEMS = [
  { label: "Candidates", href: "/candidates", icon: Users },
  { label: "Suppliers", href: "/suppliers", icon: Truck },
  { label: "Products", href: "/products", icon: Package },
  { label: "Orders", href: "/orders", icon: ShoppingCart },
  { label: "Margins", href: "/margins", icon: TrendingUp },
  { label: "Creatives", href: "/creatives", icon: Image },
  { label: "Support", href: "/support", icon: Headphones },
  { label: "Alerts", href: "/alerts", icon: Bell },
  { label: "Workflow Runs", href: "/workflow-runs", icon: Workflow },
  { label: "Audit Log",     href: "/audit-logs",   icon: ClipboardList },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-56 flex-col border-r border-[#1e2130] bg-[#0f1117]">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2 border-b border-[#1e2130] px-4">
        <div className="flex h-6 w-6 items-center justify-center rounded bg-indigo-600">
          <Zap className="h-3.5 w-3.5 text-white" />
        </div>
        <span className="text-sm font-semibold text-white">EcomOps</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ label, href, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={clsx(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-[#1a1e2e] text-white"
                      : "text-[#8b8fa8] hover:bg-[#161928] hover:text-[#e2e4f0]"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-[#1e2130] px-4 py-3">
        <p className="text-xs text-[#8b8fa8]">Phase 1</p>
      </div>
    </aside>
  );
}
