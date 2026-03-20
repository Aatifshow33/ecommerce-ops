import { getOrders } from "../../lib/api";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const result = await getOrders(20);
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
                <th className="pb-3 pr-6 font-medium">Total</th>
                <th className="pb-3 font-medium">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2a2d3e]">
              {orders.map((o) => (
                <tr key={o.id} className="text-[#c9cdd9]">
                  <td className="py-3 pr-6 font-medium text-white">
                    #{o.orderNumber}
                  </td>
                  <td className="py-3 pr-6">{o.customer?.email ?? "—"}</td>
                  <td className="py-3 pr-6 capitalize">
                    {o.financialStatus.replace(/_/g, " ")}
                  </td>
                  <td className="py-3 pr-6 capitalize">
                    {o.fulfillmentStatus.replace(/_/g, " ")}
                  </td>
                  <td className="py-3 pr-6">${o.total}</td>
                  <td className="py-3 text-[#8b8fa8]">
                    {new Date(o.placedAt).toLocaleDateString()}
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
