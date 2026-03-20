"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updateProductAction } from "../../lib/actions";

const STATUSES = ["draft", "active", "archived", "discontinued"] as const;

const STATUS_COLORS: Record<string, string> = {
  draft: "text-[#8b8fa8]",
  active: "text-green-400",
  archived: "text-[#555a75]",
  discontinued: "text-red-400",
};

interface Props {
  id: string;
  currentStatus: string;
}

export function ProductStatusSelect({ id, currentStatus }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [pending, setPending] = useState(false);
  const [flashError, setFlashError] = useState(false);

  async function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value;
    const prev = status;
    setStatus(next); // optimistic
    setPending(true);
    setFlashError(false);

    const result = await updateProductAction(id, { status: next });

    if ("error" in result) {
      setStatus(prev); // revert
      setFlashError(true);
      setTimeout(() => setFlashError(false), 2000);
    } else {
      router.refresh();
    }
    setPending(false);
  }

  return (
    <select
      value={status}
      onChange={handleChange}
      disabled={pending}
      className={[
        "cursor-pointer rounded border border-transparent bg-transparent py-0.5 pl-1 pr-5 text-xs",
        "focus:border-[#2a2d3e] focus:outline-none focus:bg-[#0f1117]",
        "disabled:opacity-50",
        flashError ? "text-red-400" : (STATUS_COLORS[status] ?? "text-[#c9cdd9]"),
      ].join(" ")}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s} className="bg-[#1a1e2e] text-white capitalize">
          {s}
        </option>
      ))}
    </select>
  );
}
