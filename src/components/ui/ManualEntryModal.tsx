import React, { useState } from 'react';
import { X } from 'lucide-react';
import { LEDGER_CATEGORIES } from '../../utils/categorizer';
import type { Provider, TransactionData, TransactionType } from '../../utils/types';

interface ManualEntryModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (tx: TransactionData) => Promise<void>;
}

export const ManualEntryModal: React.FC<ManualEntryModalProps> = ({ open, onClose, onSave }) => {
  const [direction, setDirection] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [provider, setProvider] = useState<Provider>('CASH');
  const [amount, setAmount] = useState('');
  const [party, setParty] = useState('');
  const [category, setCategory] = useState('Food & Dining');
  const [notes, setNotes] = useState('');
  const [dateStr, setDateStr] = useState(() => new Date().toISOString().slice(0, 16));
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    setSaving(true);
    try {
      const type: TransactionType = direction === 'EXPENSE' ? 'MANUAL_EXPENSE' : 'MANUAL_INCOME';
      const ts = dateStr ? new Date(dateStr) : new Date();
      const tx: TransactionData = {
        transactionId: `MAN_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        provider,
        type,
        amount: numeric,
        currency: 'KES',
        otherParty: party.trim() || (direction === 'EXPENSE' ? 'Cash Spent' : 'Cash Received'),
        timestamp: Number.isNaN(ts.getTime()) ? new Date() : ts,
        rawMessage: notes.trim() || 'Added manually',
        notes: notes.trim() || undefined,
        category: direction === 'INCOME' && category === 'Food & Dining' ? 'Income' : category,
        transactionCost: 0,
        source: 'MANUAL',
      };
      await onSave(tx);
      setAmount('');
      setParty('');
      setNotes('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe max-h-[90vh] overflow-y-auto animate-sheet shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            Add Money Entry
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

        <div className="grid grid-cols-2 gap-1.5 p-1 glass-subcard mb-4">
          <button
            type="button"
            onClick={() => setDirection('EXPENSE')}
            className={`py-2 rounded-xl text-xs font-semibold transition-all ${
              direction === 'EXPENSE'
                ? 'bg-white dark:bg-white/10 text-slate-950 dark:text-white shadow-xs'
                : 'text-slate-500'
            }`}
          >
            Money Spent (-)
          </button>
          <button
            type="button"
            onClick={() => setDirection('INCOME')}
            className={`py-2 rounded-xl text-xs font-semibold transition-all ${
              direction === 'INCOME'
                ? 'bg-white dark:bg-white/10 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-500'
            }`}
          >
            Money Received (+)
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Amount (KES)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xl font-bold tabular-nums text-slate-950 dark:text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              {direction === 'EXPENSE' ? 'Paid to / What was it?' : 'Received from / Source'}
            </label>
            <input
              type="text"
              required
              value={party}
              onChange={(e) => setParty(e.target.value)}
              placeholder="e.g. Corner Café, Lunch, Salary"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Wallet</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as Provider)}
                className="w-full px-3 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none"
              >
                <option value="CASH">Cash</option>
                <option value="MPESA">M-Pesa</option>
                <option value="AIRTEL_MONEY">Airtel Money</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none"
              >
                {LEDGER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Note (optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt details"
                className="w-full px-3 py-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-5 w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Entry'}
        </button>
      </form>
    </div>
  );
};
