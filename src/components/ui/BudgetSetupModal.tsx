import React, { useState } from 'react';
import { X } from 'lucide-react';
import { LEDGER_CATEGORIES } from '../../utils/categorizer';
import type { BudgetMap } from '../../utils/types';

interface BudgetSetupModalProps {
  open: boolean;
  initialBudgets: BudgetMap;
  onSave: (budgets: BudgetMap) => Promise<void>;
  onClose: () => void;
}

const BUDGETABLE_CATEGORIES = LEDGER_CATEGORIES.filter(
  (c) => !['Income', 'Transfer', 'Uncategorized'].includes(c),
);

export const BudgetSetupModal: React.FC<BudgetSetupModalProps> = ({
  open,
  initialBudgets,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(initialBudgets)) {
      if (v > 0) out[k] = String(v);
    }
    return out;
  });

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: BudgetMap = {};
    for (const [cat, raw] of Object.entries(draft)) {
      const val = parseFloat(raw);
      if (Number.isFinite(val) && val > 0) cleaned[cat] = val;
    }
    await onSave(cleaned);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-[#111114] border-t sm:border border-[#E4E4E0] dark:border-[#232329] w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-safe max-h-[85vh] flex flex-col"
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Monthly Budgets
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-xs text-zinc-500 mb-4">Set monthly spending caps in KES (leave blank for no cap).</p>

        <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
          {BUDGETABLE_CATEGORIES.map((cat) => (
            <div
              key={cat}
              className="flex items-center justify-between gap-3 py-2 border-b border-[#E4E4E0]/70 dark:border-[#232329]/70 last:border-b-0"
            >
              <span className="text-sm text-zinc-800 dark:text-zinc-200">{cat}</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="100"
                value={draft[cat] || ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, [cat]: e.target.value }))}
                placeholder="No limit"
                className="w-28 px-3 py-1.5 text-right rounded-lg bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm tabular-nums text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="mt-4 w-full py-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold active:scale-[0.98] transition-transform"
        >
          Save Budgets
        </button>
      </form>
    </div>
  );
};
