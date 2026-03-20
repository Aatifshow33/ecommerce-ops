"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolveTicketAction } from "../../lib/actions";

interface Props {
  ticketId: string;
}

export function ResolveTicketForm({ ticketId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await resolveTicketAction(ticketId, formData);
    if ("error" in result) {
      setError(result.error);
      setPending(false);
    } else {
      setResolved(true);
      setOpen(false);
      setPending(false);
      router.refresh();
    }
  }

  if (resolved) {
    return (
      <span className="text-xs text-green-400">Resolved</span>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
      >
        Resolve
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 pt-1">
      <div>
        <textarea
          name="finalResolution"
          required
          rows={2}
          placeholder="Resolution notes…"
          className="w-full rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1.5 text-xs text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none resize-none"
        />
      </div>
      <div>
        <input
          name="refundAmount"
          type="number"
          min="0"
          step="0.01"
          placeholder="Refund $ (optional)"
          className="w-32 rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1 text-xs text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none"
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {pending ? "Resolving…" : "Confirm"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="text-xs text-[#8b8fa8] hover:text-white transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
