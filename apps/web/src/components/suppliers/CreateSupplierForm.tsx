"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSupplierAction } from "../../lib/actions";

export function CreateSupplierForm() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createSupplierAction(formData);
      if ("error" in result) {
        setError(result.error);
      } else {
        setOpen(false);
        router.refresh();
      }
    });
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
      >
        + Add Supplier
      </button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-[#2a2d3e] bg-[#1a1e2e] p-4 space-y-3"
    >
      <p className="text-sm font-medium text-white">New Supplier</p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">
            Supplier Name <span className="text-red-400">*</span>
          </label>
          <input
            name="supplierName"
            required
            placeholder="Acme Co."
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">
            Product Family <span className="text-red-400">*</span>
          </label>
          <input
            name="productFamily"
            required
            placeholder="health-wellness"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">
            Country <span className="text-red-400">*</span>
          </label>
          <input
            name="country"
            required
            placeholder="CN"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">Contact Email</label>
          <input
            name="contactEmail"
            type="email"
            placeholder="supplier@example.com"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">Contact Name</label>
          <input
            name="contactName"
            placeholder="Jane Smith"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">Unit Cost ($)</label>
          <input
            name="unitCost"
            type="number"
            min="0"
            step="0.01"
            placeholder="8.50"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-xs text-[#8b8fa8] mb-1">Lead Time (days)</label>
          <input
            name="leadTimeDays"
            type="number"
            min="1"
            step="1"
            placeholder="21"
            className="w-full rounded border border-[#2a2d3e] bg-[#0f1117] px-2 py-1.5 text-sm text-white placeholder-[#555] focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={isPending}
          className="rounded bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Create"}
        </button>
        <button
          type="button"
          onClick={() => { setOpen(false); setError(null); }}
          className="rounded border border-[#2a2d3e] px-3 py-1.5 text-sm text-[#8b8fa8] hover:text-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
