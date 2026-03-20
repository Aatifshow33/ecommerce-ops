"use client";

import { useState, useTransition } from "react";
import { updateOrderAction } from "../../lib/actions";

const OPTIONS = [
  "unfulfilled",
  "partially_fulfilled",
  "fulfilled",
  "cancelled",
] as const;

const STATUS_COLORS: Record<string, string> = {
  unfulfilled: "text-yellow-400",
  partially_fulfilled: "text-blue-400",
  fulfilled: "text-green-400",
  cancelled: "text-[#8b8fa8]",
};

function label(s: string) {
  return s.replace(/_/g, " ");
}

interface Props {
  orderId: string;
  initialStatus: string;
}

export function OrderFulfillmentSelect({ orderId, initialStatus }: Props) {
  const [value, setValue] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();
  const [flashError, setFlashError] = useState(false);

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateOrderAction(orderId, { fulfillmentStatus: next });
      if ("error" in result) {
        setValue(prev);
        setFlashError(true);
        setTimeout(() => setFlashError(false), 2000);
      }
    });
  }

  return (
    <select
      value={value}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className={`rounded border border-transparent bg-transparent text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 ${flashError ? "text-red-400" : (STATUS_COLORS[value] ?? "text-[#8b8fa8]")}`}
    >
      {OPTIONS.map((opt) => (
        <option key={opt} value={opt} className="bg-[#1a1e2e] text-white">
          {label(opt)}
        </option>
      ))}
    </select>
  );
}
