"use client";

import { useState, useTransition } from "react";
import { updateTicketSentimentAction } from "../../lib/actions";

const OPTIONS = ["positive", "neutral", "negative"] as const;

const STATUS_COLORS: Record<string, string> = {
  positive: "text-green-400",
  neutral: "text-[#8b8fa8]",
  negative: "text-red-400",
};

interface Props {
  ticketId: string;
  initialSentiment: string | null;
}

export function TicketSentimentSelect({ ticketId, initialSentiment }: Props) {
  const [value, setValue] = useState(initialSentiment ?? "");
  const [isPending, startTransition] = useTransition();
  const [flashError, setFlashError] = useState(false);

  function handleChange(next: string) {
    const prev = value;
    setValue(next);
    startTransition(async () => {
      const sentiment = next === "" ? null : next;
      const result = await updateTicketSentimentAction(ticketId, sentiment);
      if ("error" in result) {
        setValue(prev);
        setFlashError(true);
        setTimeout(() => setFlashError(false), 2000);
      }
    });
  }

  const colorClass = value
    ? (STATUS_COLORS[value] ?? "text-[#8b8fa8]")
    : "text-[#555a75]";

  return (
    <select
      value={value}
      disabled={isPending}
      onChange={(e) => handleChange(e.target.value)}
      className={`rounded border border-transparent bg-transparent text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-60 ${flashError ? "text-red-400" : colorClass}`}
    >
      <option value="" className="bg-[#1a1e2e] text-[#8b8fa8]">
        — sentiment
      </option>
      {OPTIONS.map((opt) => (
        <option key={opt} value={opt} className="bg-[#1a1e2e] text-white">
          {opt}
        </option>
      ))}
    </select>
  );
}
