import React from 'react';
import { format } from 'date-fns';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, RotateCcw } from 'lucide-react';
import { formatMoney, providerLabel, transactionTone, typeLabel } from '../../utils/formatters';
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
  const displayName = tx.userLabel || tx.otherParty || 'Unknown';
  const currency = tx.currency || 'KES';

  const icon =
    tx.type === 'REVERSAL' ? (
      <RotateCcw size={15} />
    ) : tone === 'income' ? (
      <ArrowDownLeft size={16} />
    ) : tone === 'transfer' ? (
      <ArrowLeftRight size={15} />
    ) : (
      <ArrowUpRight size={16} />
    );

  const iconBg =
    tone === 'income'
      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
      : tone === 'transfer'
        ? 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
        : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200';

  const amountColor =
    tone === 'income'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'transfer'
        ? 'text-zinc-500 dark:text-zinc-400'
        : 'text-zinc-900 dark:text-zinc-100';

  const prefix = tone === 'income' ? '+' : tone === 'transfer' ? '' : '-';

  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 active:bg-zinc-100 dark:active:bg-zinc-800/60 transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${iconBg}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
            {displayName}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
            {tx.category || typeLabel(tx.type)} · {providerLabel(tx.provider, tx.accountName)}
            {showDate ? ` · ${format(tx.timestamp, 'MMM d, HH:mm')}` : ` · ${format(tx.timestamp, 'HH:mm')}`}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0">
        <p className={`text-sm font-semibold tabular-nums ${amountColor}`}>
          {prefix}
          {formatMoney(tx.amount, currency, hidden)}
        </p>
        {(tx.transactionCost ?? 0) > 0 && !hidden && (
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums mt-0.5">
            Fee {formatMoney(tx.transactionCost!, currency, false)}
          </p>
        )}
      </div>
    </button>
  );
};
