"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createCandidateAction } from "../../lib/actions";

export function CreateCandidateForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const result = await createCandidateAction(formData);
    if ("error" in result) {
      setError(result.error);
      setPending(false);
    } else {
      (e.target as HTMLFormElement).reset();
      setOpen(false);
      setPending(false);
      router.refresh();
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        + Add Candidate
      </button>
    );
  }

  return (
    <div className="mb-6 rounded-lg border border-[#2a2d3e] bg-[#1a1e2e] p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-medium text-white">New Candidate</p>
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

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-[#8b8fa8]">
              Source <span className="text-red-400">*</span>
            </label>
            <input
              name="source"
              type="text"
              required
              placeholder="e.g. tiktok-scrape"
              className="w-full rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1.5 text-sm text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#8b8fa8]">
              Normalized Name <span className="text-red-400">*</span>
            </label>
            <input
              name="normalizedName"
              type="text"
              required
              placeholder="e.g. Posture Corrector Pro"
              className="w-full rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1.5 text-sm text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#8b8fa8]">
              Product Family <span className="text-red-400">*</span>
            </label>
            <input
              name="productFamily"
              type="text"
              required
              placeholder="e.g. health-wellness"
              className="w-full rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1.5 text-sm text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="w-32">
          <label className="mb-1 block text-xs text-[#8b8fa8]">
            Overall Score (0–10)
          </label>
          <input
            name="overallScore"
            type="number"
            min="0"
            max="10"
            step="0.1"
            placeholder="—"
            className="w-full rounded-md border border-[#2a2d3e] bg-[#0f1117] px-3 py-1.5 text-sm text-white placeholder-[#555a75] focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {error && (
          <p className="text-xs text-red-400">{error}</p>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {pending ? "Saving…" : "Save Candidate"}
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
    </div>
  );
}
