import React, { useState } from 'react';
import { format } from 'date-fns';
import { ArrowLeftRight, Copy, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { LEDGER_CATEGORIES } from '../../utils/categorizer';
import { formatMoney, providerLabel, transactionTone, typeLabel } from '../../utils/formatters';
import type { TransactionData } from '../../utils/types';
import { ConfirmModal } from './ConfirmModal';

interface TransactionDetailModalProps {
  transaction: TransactionData | null;
  onClose: () => void;
  onUpdate: (tx: TransactionData) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  transaction,
  onClose,
  onUpdate,
  onDelete,
}) => {
  const [label, setLabel] = useState(transaction?.userLabel || '');
  const [category, setCategory] = useState(transaction?.category || 'Uncategorized');
  const [notes, setNotes] = useState(transaction?.notes || '');
  const [isInternalTransfer, setIsInternalTransfer] = useState(
    Boolean(transaction?.isInternalTransfer),
  );
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (!transaction) return null;

  const tone = transactionTone(transaction);
  const currency = transaction.currency || 'KES';

  const handleSave = async () => {
    await onUpdate({
      ...transaction,
      userLabel: label.trim() || undefined,
      category,
      notes: notes.trim() || undefined,
      isInternalTransfer,
    });
    toast.success('Transaction updated');
    onClose();
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(transaction.transactionId);
      toast.success('Transaction ID copied');
    } catch {
      toast.info(transaction.transactionId);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="bg-white dark:bg-[#111114] border-t sm:border border-[#E4E4E0] dark:border-[#232329] w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 pb-safe max-h-[90vh] overflow-y-auto">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-xs font-medium text-zinc-500">
                {providerLabel(transaction.provider, transaction.accountName)} ·{' '}
                {typeLabel(transaction.type)}
              </p>
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {transaction.userLabel || transaction.otherParty}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="fintech-subcard p-4 mb-4 flex items-baseline justify-between">
            <div>
              <p className="text-xs text-zinc-500">Amount</p>
              <p
                className={`text-2xl font-bold tabular-nums mt-0.5 ${
                  tone === 'income'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {tone === 'income' ? '+' : tone === 'transfer' ? '' : '-'}
                {formatMoney(transaction.amount, currency)}
              </p>
            </div>
            {(transaction.transactionCost ?? 0) > 0 && (
              <div className="text-right">
                <p className="text-xs text-zinc-500">Fee</p>
                <p className="text-sm font-medium tabular-nums text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {formatMoney(transaction.transactionCost!, currency)}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 mb-4 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-[#E4E4E0]/60 dark:border-[#232329]/60">
              <span className="text-zinc-500">Date & Time</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-medium tabular-nums">
                {format(transaction.timestamp, 'MMM d, yyyy · HH:mm')}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-[#E4E4E0]/60 dark:border-[#232329]/60">
              <span className="text-zinc-500">Reference</span>
              <button
                type="button"
                onClick={handleCopyId}
                className="font-mono text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5 hover:underline"
              >
                {transaction.transactionId}
                <Copy size={12} className="text-zinc-400" />
              </button>
            </div>
            {transaction.balance !== undefined && (
              <div className="flex items-center justify-between py-1.5 border-b border-[#E4E4E0]/60 dark:border-[#232329]/60">
                <span className="text-zinc-500">Closing Balance</span>
                <span className="text-zinc-900 dark:text-zinc-100 font-medium tabular-nums">
                  {formatMoney(transaction.balance, currency)}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Custom Label</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={transaction.otherParty}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none"
              >
                {LEDGER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional personal note"
                className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
              />
            </div>

            <label className="flex items-center justify-between fintech-subcard px-3.5 py-2.5 cursor-pointer">
              <div className="flex items-center gap-2.5">
                <ArrowLeftRight size={15} className="text-zinc-500" />
                <div>
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Internal Transfer
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Exclude from spending & income totals
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isInternalTransfer}
                onChange={(e) => setIsInternalTransfer(e.target.checked)}
                className="w-4 h-4 accent-zinc-900 dark:accent-zinc-100"
              />
            </label>
          </div>

          <div className="fintech-subcard p-3 mb-4">
            <p className="text-[11px] font-medium text-zinc-500 mb-1">Original Message</p>
            <p className="text-xs font-mono text-zinc-700 dark:text-zinc-300 leading-relaxed break-words">
              {transaction.rawMessage}
            </p>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="px-3.5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center"
              aria-label="Delete transaction"
            >
              <Trash2 size={16} />
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold active:scale-[0.98] transition-transform"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete Transaction?"
        description="This permanently removes the entry from your local database. If it came from an SMS, a future Full Resync may re-import it."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await onDelete(transaction.transactionId);
          toast.success('Transaction deleted');
          onClose();
        }}
      />
    </>
  );
};
