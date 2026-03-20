"use client";

import { useState, useTransition } from "react";
import { updateSupplierAction } from "../../lib/actions";

const OPTIONS = ["not_requested", "requested", "received", "rejected"] as const;

const STATUS_COLORS: Record<string, string> = {
  not_requested: "text-[#8b8fa8]",
  requested: "text-yellow-400",
  received: "text-green-400",
  rejected: "text-red-400",
};

interface Props {
  supplierId: string;
  initialStatus: string;
}

export function SupplierSampleStatusSelect({ supplierId, initialStatus }: Props) {
  const [value, setValue] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();
  const [flashError, setFlashError] = useState(false);

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateSupplierAction(supplierId, { sampleStatus: next });
      if ("error" in result) {
        setValue(prev);
        setFlashError(true);
        setTimeout(() => setFlashError(false), 2000);
      }
    });
  }

  const colorClass = flashError ? "text-red-400" : (STATUS_COLORS[value] ?? "text-[#8b8fa8]");

  return (
    <select
      value={value}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className={`rounded border border-transparent bg-transparent text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 ${colorClass}`}
    >
      {OPTIONS.map((opt) => (
        <option key={opt} value={opt} className="bg-[#1a1e2e] text-white">
          {opt.replace(/_/g, " ")}
        </option>
      ))}
    </select>
  );
}
