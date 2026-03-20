"use client";

import { useState, useTransition } from "react";
import { updateSupplierAction } from "../../lib/actions";

const STATUS_COLORS: Record<string, string> = {
  unverified: "text-yellow-400",
  verified: "text-green-400",
  rejected: "text-red-400",
};

const OPTIONS = ["unverified", "verified", "rejected"] as const;

interface Props {
  supplierId: string;
  initialStatus: string;
}

export function SupplierVerificationSelect({ supplierId, initialStatus }: Props) {
  const [value, setValue] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateSupplierAction(supplierId, {
        verificationStatus: next,
      });
      if ("error" in result) {
        setValue(prev); // revert on failure
      }
    });
  }

  return (
    <select
      value={value}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className={`rounded border border-transparent bg-transparent text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 ${STATUS_COLORS[value] ?? "text-[#8b8fa8]"}`}
    >
      {OPTIONS.map((opt) => (
        <option key={opt} value={opt} className="bg-[#1a1e2e] text-white">
          {opt}
        </option>
      ))}
    </select>
  );
}
