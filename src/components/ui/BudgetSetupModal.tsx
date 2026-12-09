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
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSave}
        className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe max-h-[85vh] flex flex-col animate-sheet shadow-2xl"
      >
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            Monthly Spending Limits
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Set how much you want to spend per month in KES (leave empty for no limit).
        </p>

        <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
          {BUDGETABLE_CATEGORIES.map((cat) => (
            <div
              key={cat}
              className="flex items-center justify-between gap-3 py-2 border-b border-slate-200/60 dark:border-white/[0.06] last:border-b-0"
            >
              <span className="text-sm text-slate-800 dark:text-slate-200">{cat}</span>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="100"
                value={draft[cat] || ''}
                onChange={(e) => setDraft((prev) => ({ ...prev, [cat]: e.target.value }))}
                placeholder="No limit"
                className="w-28 px-3 py-1.5 text-right rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm tabular-nums text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          className="mt-4 w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition-all"
        >
          Save Limits
        </button>
      </form>
    </div>
  );
};
