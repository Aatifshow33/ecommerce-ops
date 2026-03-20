"use client";

import { useState, useTransition } from "react";
import { updateCreativeStatusAction } from "../../lib/actions";

const OPTIONS = ["draft", "review", "approved", "live", "paused", "archived"] as const;

const STATUS_COLORS: Record<string, string> = {
  draft: "text-[#8b8fa8]",
  review: "text-yellow-400",
  approved: "text-blue-400",
  live: "text-green-400",
  paused: "text-orange-400",
  archived: "text-[#555a75]",
};

interface Props {
  creativeId: string;
  initialStatus: string;
}

export function CreativeStatusSelect({ creativeId, initialStatus }: Props) {
  const [value, setValue] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();
  const [flashError, setFlashError] = useState(false);

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const result = await updateCreativeStatusAction(creativeId, { status: next });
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
          {opt}
        </option>
      ))}
    </select>
  );
}
