import React, { useMemo, useState } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { format } from 'date-fns';
import { Search, Tag, X } from 'lucide-react';
import { useLedger } from '../../context/useLedger';
import { isRealExpense, isRealIncome } from '../../utils/analytics';
import { formatMoney, formatRelativeDay, providerLabel } from '../../utils/formatters';
import type { Provider, TransactionData } from '../../utils/types';
import { TransactionDetailModal } from '../ui/TransactionDetailModal';
import { TransactionRow } from '../ui/TransactionRow';

type FlowFilter = 'ALL' | 'OUT' | 'IN' | 'TRANSFER';

type ListRow =
  | { kind: 'header'; key: string; label: string; dayOut: number }
  | { kind: 'tx'; key: string; tx: TransactionData };

interface HistoryViewProps {
  initialCategory?: string | null;
  onClearCategory?: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  initialCategory,
  onClearCategory,
}) => {
  const {
    transactions,
    categoryRules,
    preferences,
    updateTransaction,
    deleteTransaction,
    saveCategoryRules,
    recategorizeAll,
  } = useLedger();

  const [query, setQuery] = useState('');
  const [providerFilter, setProviderFilter] = useState<'ALL' | Provider>('ALL');
  const [flowFilter, setFlowFilter] = useState<FlowFilter>('ALL');
  const [selectedTx, setSelectedTx] = useState<TransactionData | null>(null);

  const providersPresent = useMemo(() => {
    const set = new Set<Provider>();
    for (const t of transactions) set.add(t.provider);
    return Array.from(set);
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((t) => {
      if (initialCategory && (t.category || 'Uncategorized') !== initialCategory) return false;
      if (providerFilter !== 'ALL' && t.provider !== providerFilter) return false;
      if (flowFilter === 'OUT' && !isRealExpense(t)) return false;
      if (flowFilter === 'IN' && !isRealIncome(t)) return false;
      if (flowFilter === 'TRANSFER' && !t.isInternalTransfer && t.type !== 'REVERSAL') return false;
      if (!q) return true;
      return (
        t.otherParty.toLowerCase().includes(q) ||
        (t.userLabel || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        t.transactionId.toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, query, providerFilter, flowFilter, initialCategory]);

  const groupedRows = useMemo<ListRow[]>(() => {
    const now = new Date();
    const groups: Array<{ dayKey: string; label: string; txns: TransactionData[]; dayOut: number }> =
      [];
    const groupMap = new Map<string, number>();

    for (const tx of filtered) {
      const dayKey = format(tx.timestamp, 'yyyy-MM-dd');
      let idx = groupMap.get(dayKey);
      if (idx === undefined) {
        idx = groups.length;
        groupMap.set(dayKey, idx);
        groups.push({
          dayKey,
          label: formatRelativeDay(tx.timestamp, now),
          txns: [],
          dayOut: 0,
        });
      }
      groups[idx].txns.push(tx);
      if (isRealExpense(tx) && Number.isFinite(tx.amount)) {
        groups[idx].dayOut += tx.amount;
      }
    }

    const flat: ListRow[] = [];
    for (const g of groups) {
      flat.push({ kind: 'header', key: `hdr_${g.dayKey}`, label: g.label, dayOut: g.dayOut });
      for (const tx of g.txns) {
        flat.push({ kind: 'tx', key: tx.transactionId, tx });
      }
    }
    return flat;
  }, [filtered]);

  const handleCreateRule = async (keyword: string, category: string) => {
    const cleaned = keyword.trim().toLowerCase();
    if (!cleaned) return;
    const nextRules = categoryRules.filter((r) => r.keyword.toLowerCase() !== cleaned);
    await saveCategoryRules([...nextRules, { id: `${Date.now()}`, keyword: cleaned, category }]);
    await recategorizeAll();
  };

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-24 flex flex-col h-screen">
      <header className="pt-4 pb-3 shrink-0 space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              History
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tap any entry to rename, add a note, or change its category
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums shrink-0">
            {filtered.length} shown
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search person, shop, category, or note..."
            className="w-full pl-9 pr-9 py-2.5 rounded-2xl glass-card text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div
          data-no-swipe="true"
          className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5"
        >
          {initialCategory && (
            <button
              type="button"
              onClick={() => onClearCategory?.()}
              className="px-3 py-1 rounded-xl text-xs font-semibold shrink-0 bg-emerald-600 text-white flex items-center gap-1"
            >
              <Tag size={11} />
              {initialCategory}
              <X size={12} />
            </button>
          )}

          {(['ALL', 'OUT', 'IN', 'TRANSFER'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFlowFilter(f)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                flowFilter === f
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {f === 'ALL' ? 'All' : f === 'OUT' ? 'Spent' : f === 'IN' ? 'Received' : 'Transfers'}
            </button>
          ))}

          {providersPresent.length > 1 &&
            providersPresent.map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() => setProviderFilter(providerFilter === prov ? 'ALL' : prov)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                  providerFilter === prov
                    ? 'bg-emerald-600 text-white'
                    : 'glass-card text-slate-600 dark:text-slate-300'
                }`}
              >
                {providerLabel(prov)}
              </button>
            ))}
        </div>
      </header>

      <div className="glass-card flex-1 min-h-0 overflow-hidden mb-3">
        {groupedRows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No matching transactions
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing your search or switching filters.
            </p>
          </div>
        ) : (
          <Virtuoso
            style={{ height: '100%' }}
            initialItemCount={Math.min(18, groupedRows.length)}
            data={groupedRows}
            itemContent={(_, row) =>
              row.kind === 'header' ? (
                <div className="px-4 py-2 bg-slate-100/80 dark:bg-white/[0.03] border-b border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span>{row.label}</span>
                  {row.dayOut > 0 && (
                    <span className="tabular-nums">
                      Spent {formatMoney(row.dayOut, 'KES', preferences.privacyMode)}
                    </span>
                  )}
                </div>
              ) : (
                <div className="border-b border-slate-200/60 dark:border-white/[0.06]">
                  <TransactionRow
                    tx={row.tx}
                    hidden={preferences.privacyMode}
                    onSelect={setSelectedTx}
                    showDate={false}
                  />
                </div>
              )
            }
          />
        )}
      </div>

      <TransactionDetailModal
        key={selectedTx?.transactionId || 'none'}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdate={updateTransaction}
        onDelete={deleteTransaction}
        onCreateRule={handleCreateRule}
      />
    </div>
  );
};
