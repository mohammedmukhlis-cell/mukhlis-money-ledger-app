import React, { useState } from 'react';
import { format } from 'date-fns';
import { ArrowLeftRight, ChevronDown, Copy, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { LEDGER_CATEGORIES } from '../../utils/categorizer';
import { getCategoryMeta } from '../../utils/categoryMeta';
import {
  formatDisplayName,
  formatMoney,
  providerLabel,
  transactionTone,
  typeLabel,
} from '../../utils/formatters';
import type { TransactionData } from '../../utils/types';
import { ConfirmModal } from './ConfirmModal';

interface TransactionDetailModalProps {
  transaction: TransactionData | null;
  onClose: () => void;
  onUpdate: (tx: TransactionData) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateRule?: (keyword: string, category: string) => Promise<void>;
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  transaction,
  onClose,
  onUpdate,
  onDelete,
  onCreateRule,
}) => {
  const [label, setLabel] = useState(transaction?.userLabel || '');
  const [category, setCategory] = useState(transaction?.category || 'Uncategorized');
  const [notes, setNotes] = useState(transaction?.notes || '');
  const [isInternalTransfer, setIsInternalTransfer] = useState(
    Boolean(transaction?.isInternalTransfer),
  );
  const [rememberRule, setRememberRule] = useState(false);
  const [showRawSms, setShowRawSms] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  if (!transaction) return null;

  const tone = transactionTone(transaction);
  const currency = transaction.currency || 'KES';
  const cleanTitle = transaction.userLabel || formatDisplayName(transaction.otherParty);
  const meta = getCategoryMeta(category);
  const CategoryIcon = meta.icon;
  const categoryChanged = category !== (transaction.category || 'Uncategorized');
  const ruleKeyword = formatDisplayName(transaction.otherParty);

  const handleSave = async () => {
    await onUpdate({
      ...transaction,
      userLabel: label.trim() || undefined,
      category,
      notes: notes.trim() || undefined,
      isInternalTransfer,
    });
    if (rememberRule && onCreateRule && ruleKeyword && ruleKeyword !== 'Unknown') {
      await onCreateRule(ruleKeyword, category);
      toast.success(`Saved & always using ${category} for ${ruleKeyword}`);
    } else {
      toast.success('Changes saved');
    }
    onClose();
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(transaction.transactionId);
      toast.success('Confirmation code copied');
    } catch {
      toast.info(transaction.transactionId);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 pb-safe max-h-[90vh] overflow-y-auto animate-sheet shadow-2xl">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${meta.badgeClass}`}
              >
                <CategoryIcon size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {providerLabel(transaction.provider, transaction.accountName)} ·{' '}
                  {typeLabel(transaction.type)}
                </p>
                <h2 className="text-lg font-semibold text-slate-950 dark:text-white truncate mt-0.5">
                  {cleanTitle}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <div className="glass-subcard p-4 mb-4 flex items-baseline justify-between">
            <div>
              <p className="text-xs text-slate-500">Amount</p>
              <p
                className={`text-2xl font-bold tabular-nums mt-0.5 ${
                  tone === 'income'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-950 dark:text-white'
                }`}
              >
                {tone === 'income' ? '+' : tone === 'transfer' ? '' : '-'}
                {formatMoney(transaction.amount, currency)}
              </p>
            </div>
            {(transaction.transactionCost ?? 0) > 0 && (
              <div className="text-right">
                <p className="text-xs text-slate-500">Transaction Fee</p>
                <p className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300 mt-0.5">
                  {formatMoney(transaction.transactionCost!, currency)}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5 mb-4 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
              <span className="text-slate-500">Date & Time</span>
              <span className="text-slate-900 dark:text-slate-100 font-medium tabular-nums">
                {format(transaction.timestamp, 'MMM d, yyyy · HH:mm')}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
              <span className="text-slate-500">Confirmation Code</span>
              <button
                type="button"
                onClick={handleCopyId}
                className="font-mono text-slate-900 dark:text-slate-100 flex items-center gap-1.5 hover:underline"
              >
                {transaction.transactionId}
                <Copy size={12} className="text-slate-400" />
              </button>
            </div>
            {transaction.balance !== undefined && (
              <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60 dark:border-white/10">
                <span className="text-slate-500">Balance After</span>
                <span className="text-slate-900 dark:text-slate-100 font-medium tabular-nums">
                  {formatMoney(transaction.balance, currency)}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Display Name</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={cleanTitle}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none"
              >
                {LEDGER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {onCreateRule && categoryChanged && ruleKeyword && ruleKeyword !== 'Unknown' && (
              <label className="flex items-start justify-between gap-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Sparkles size={15} className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      Always put &ldquo;{ruleKeyword}&rdquo; under {category}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Saves a rule and updates past transactions automatically
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={rememberRule}
                  onChange={(e) => setRememberRule(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
                />
              </label>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Personal Note</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (e.g. lunch with friends)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <label className="flex items-center justify-between glass-subcard px-3.5 py-2.5 cursor-pointer">
              <div className="flex items-center gap-2.5 pr-2">
                <ArrowLeftRight size={15} className="text-slate-500 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-slate-900 dark:text-white">
                    Move Between My Own Accounts
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Don&apos;t count this as Money In or Money Out
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isInternalTransfer}
                onChange={(e) => setIsInternalTransfer(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 shrink-0"
              />
            </label>
          </div>

          {/* Collapsible raw SMS */}
          <div className="glass-subcard mb-4 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRawSms((prev) => !prev)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              <span>Original SMS Message</span>
              <ChevronDown
                size={15}
                className={`transition-transform ${showRawSms ? 'rotate-180' : ''}`}
              />
            </button>
            {showRawSms && (
              <p className="px-3.5 pb-3 text-xs font-mono text-slate-600 dark:text-slate-300 leading-relaxed break-words border-t border-slate-200/60 dark:border-white/10 pt-2.5">
                {transaction.rawMessage}
              </p>
            )}
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="px-4 py-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 size={14} />
              Delete
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition-all"
            >
              Save Changes
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete This Entry?"
        description="This removes it from your phone's ledger. Syncing older messages later could bring it back unless it was added by hand."
        confirmLabel="Delete"
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          await onDelete(transaction.transactionId);
          toast.success('Entry deleted');
          onClose();
        }}
      />
    </>
  );
};
