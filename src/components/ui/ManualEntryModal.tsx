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
        otherParty: party.trim() || (direction === 'EXPENSE' ? 'Cash Expense' : 'Cash Income'),
        timestamp: Number.isNaN(ts.getTime()) ? new Date() : ts,
        rawMessage: notes.trim() || 'Manual ledger entry',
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
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111114] border-t sm:border border-[#E4E4E0] dark:border-[#232329] w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-safe max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Log Transaction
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

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F7F7F5] dark:bg-[#18181C] rounded-xl mb-4 border border-[#E4E4E0] dark:border-[#232329]">
          <button
            type="button"
            onClick={() => setDirection('EXPENSE')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
              direction === 'EXPENSE'
                ? 'bg-white dark:bg-[#232329] text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-500'
            }`}
          >
            Expense (-)
          </button>
          <button
            type="button"
            onClick={() => setDirection('INCOME')}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
              direction === 'INCOME'
                ? 'bg-white dark:bg-[#232329] text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-zinc-500'
            }`}
          >
            Income (+)
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">Amount (KES)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-500 mb-1">
              {direction === 'EXPENSE' ? 'Paid to / Description' : 'Received from / Source'}
            </label>
            <input
              type="text"
              required
              value={party}
              onChange={(e) => setParty(e.target.value)}
              placeholder="e.g. Corner Café, Salary"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Wallet</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as Provider)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none"
              >
                <option value="CASH">Cash</option>
                <option value="MPESA">M-Pesa</option>
                <option value="AIRTEL_MONEY">Airtel Money</option>
                <option value="BANK">Bank</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none"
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
              <label className="block text-xs font-medium text-zinc-500 mb-1">Date & Time</label>
              <input
                type="datetime-local"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs text-zinc-900 dark:text-zinc-100 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Note (optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt details"
                className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs text-zinc-900 dark:text-zinc-100 outline-none"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="mt-5 w-full py-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold active:scale-[0.98] transition-transform disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Transaction'}
        </button>
      </form>
    </div>
  );
};
