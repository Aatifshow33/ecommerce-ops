import Link from "next/link";
import { getOrders } from "../../lib/api";
import { OrderFulfillmentSelect } from "../../components/orders/OrderFulfillmentSelect";
import { OrderRiskSelect } from "../../components/orders/OrderRiskSelect";

export const dynamic = "force-dynamic";

const FINANCIAL_COLORS: Record<string, string> = {
  paid: "text-green-400",
  partially_paid: "text-yellow-400",
  pending: "text-yellow-400",
  authorized: "text-blue-400",
  refunded: "text-[#8b8fa8]",
  voided: "text-[#8b8fa8]",
};

export default async function OrdersPage() {
  const result = await getOrders(50);
  const orders = result?.items ?? [];
  const total = result?.total ?? 0;

  return (
    <div className="p-8">
      <div className="mb-6 flex items-baseline gap-3">
        <h1 className="text-xl font-semibold text-white">Orders</h1>
        {total > 0 && (
          <span className="text-sm text-[#8b8fa8]">{total} total</span>
        )}
      </div>

      {orders.length === 0 ? (
        <p className="text-sm text-[#8b8fa8]">
          {result === null
            ? "API unavailable — start the API server."
            : "No orders found."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2d3e] text-left text-xs text-[#8b8fa8] uppercase tracking-wider">
                <th className="pb-3 pr-6 font-medium">Order #</th>
                <th className="pb-3 pr-6 font-medium">Customer</th>
                <th className="pb-3 pr-6 font-medium">Financial</th>
                <th className="pb-3 pr-6 font-medium">Fulfillment</th>
                <th className="pb-3 pr-6 font-medium">Risk</th>
                <th className="pb-3 pr-6 font-medium">Total</th>
                <th className="pb-3 pr-6 font-medium">Placed</th>
                <th className="pb-3 font-medium">Log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {orders.map((o) => (
                <tr key={o.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 font-mono text-xs font-medium text-white">
                    #{o.orderNumber}
                  </td>
                  <td className="py-3 pr-6 text-xs">
                    {o.customer?.email ?? "—"}
                  </td>
                  <td className={`py-3 pr-6 text-xs capitalize ${FINANCIAL_COLORS[o.financialStatus] ?? "text-[#c9cdd9]"}`}>
                    {o.financialStatus.replace(/_/g, " ")}
                  </td>
                  <td className="py-3 pr-6">
                    <OrderFulfillmentSelect
                      orderId={o.id}
                      initialStatus={o.fulfillmentStatus}
                    />
                  </td>
                  <td className="py-3 pr-6">
                    <OrderRiskSelect
                      orderId={o.id}
                      initialStatus={o.riskStatus}
                    />
                  </td>
                  <td className="py-3 pr-6 text-xs font-mono">
                    ${Number(o.total).toFixed(2)}
                  </td>
                  <td className="py-3 pr-6 text-xs text-[#8b8fa8]">
                    {new Date(o.placedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="py-3">
                    <Link
                      href={`/audit-logs?entityType=order&entityId=${o.id}`}
                      className="text-[10px] text-[#555a75] hover:text-indigo-400"
                      title={`View audit history for order #${o.orderNumber}`}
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
