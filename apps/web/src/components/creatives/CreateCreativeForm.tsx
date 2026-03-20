"use client";

import { useState, useTransition } from "react";
import { createCreativeAction } from "../../lib/actions";

const FORMAT_OPTIONS = ["video", "image", "carousel", "ugc"] as const;
const ANGLE_OPTIONS = [
  "problem_aware",
  "solution_aware",
  "social_proof",
  "demonstration",
  "lifestyle",
] as const;

interface Props {
  products: { id: string; sku: string; title: string }[];
}

export function CreateCreativeForm({ products }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createCreativeAction(formData);
      if ("error" in result) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
      >
        + New Creative
      </button>
    );
  }

  return (
    <form action={handleSubmit} className="flex flex-wrap items-end gap-2">
      <select
        name="productId"
        required
        className="rounded border border-[#2a2d3e] bg-[#1a1e2e] px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
      >
        <option value="">— product —</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.sku} — {p.title}
          </option>
        ))}
      </select>

      <select
        name="format"
        required
        className="rounded border border-[#2a2d3e] bg-[#1a1e2e] px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
      >
        <option value="">— format —</option>
        {FORMAT_OPTIONS.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>

      <select
        name="angle"
        className="rounded border border-[#2a2d3e] bg-[#1a1e2e] px-2 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
      >
        <option value="">— angle —</option>
        {ANGLE_OPTIONS.map((a) => (
          <option key={a} value={a}>
            {a.replace(/_/g, " ")}
          </option>
        ))}
      </select>

      <input
        name="hook"
        placeholder="Hook (optional)"
        className="rounded border border-[#2a2d3e] bg-[#1a1e2e] px-2 py-1.5 text-xs text-white placeholder-[#555a75] focus:outline-none focus:ring-1 focus:ring-indigo-500"
      />

      {error && <span className="text-xs text-red-400">{error}</span>}

      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {isPending ? "Adding…" : "Add"}
      </button>
      <button
        type="button"
        onClick={() => { setOpen(false); setError(null); }}
        className="text-xs text-[#8b8fa8] hover:text-white"
      >
        Cancel
      </button>
    </form>
  );
}
