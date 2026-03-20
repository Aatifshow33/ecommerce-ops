"use client";

import { useState, useTransition } from "react";
import { updateOrderAction } from "../../lib/actions";

const OPTIONS = ["low", "medium", "high", "flagged"] as const;

const STATUS_COLORS: Record<string, string> = {
  low: "text-green-400",
  medium: "text-yellow-400",
  high: "text-orange-400",
  flagged: "text-red-400",
};

interface Props {
  orderId: string;
  initialStatus: string;
}

export function OrderRiskSelect({ orderId, initialStatus }: Props) {
  const [value, setValue] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();
  const [flashError, setFlashError] = useState(false);

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateOrderAction(orderId, { riskStatus: next });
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
          {opt}
        </option>
      ))}
    </select>
  );
}
