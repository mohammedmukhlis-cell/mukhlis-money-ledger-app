import React from 'react';
import { format } from 'date-fns';
import { getCategoryMeta } from '../../utils/categoryMeta';
import {
  formatDisplayName,
  formatMoney,
  formatRelativeDay,
  providerLabel,
  transactionTone,
  typeLabel,
} from '../../utils/formatters';
import type { TransactionData } from '../../utils/types';

interface TransactionRowProps {
  tx: TransactionData;
  hidden: boolean;
  onSelect: (tx: TransactionData) => void;
  showDate?: boolean;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({
  tx,
  hidden,
  onSelect,
  showDate = true,
}) => {
  const tone = transactionTone(tx);
  const rawName = tx.userLabel || tx.otherParty || 'Unknown';
  const displayName = tx.userLabel ? rawName : formatDisplayName(rawName);
  const currency = tx.currency || 'KES';
  const categoryName = tx.category || (tone === 'income' ? 'Income' : 'Uncategorized');
  const meta = getCategoryMeta(categoryName);
  const CategoryIcon = meta.icon;

  const amountColor =
    tone === 'income'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'transfer'
        ? 'text-slate-500 dark:text-slate-400'
        : 'text-slate-900 dark:text-slate-100';

  const prefix = tone === 'income' ? '+' : tone === 'transfer' ? '' : '-';
  const timeText = showDate
    ? `${formatRelativeDay(tx.timestamp)}, ${format(tx.timestamp, 'HH:mm')}`
    : format(tx.timestamp, 'HH:mm');

  const subtitleCategory =
    categoryName !== 'Uncategorized' ? categoryName : typeLabel(tx.type);

  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-white/[0.03] active:bg-slate-100 dark:active:bg-white/[0.06] transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${meta.badgeClass}`}
        >
          <CategoryIcon size={17} strokeWidth={2.1} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
            {displayName}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {subtitleCategory} · {providerLabel(tx.provider, tx.accountName)} · {timeText}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p className={`text-sm font-semibold tabular-nums ${amountColor}`}>
          {prefix}
          {formatMoney(tx.amount, currency, hidden)}
        </p>
        {(tx.transactionCost ?? 0) > 0 && !hidden && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
            Fee {formatMoney(tx.transactionCost!, currency, false)}
          </p>
        )}
      </div>
    </button>
  );
};
