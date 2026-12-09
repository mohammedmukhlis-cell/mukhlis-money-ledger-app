import React, { useMemo, useState } from 'react';
import { Virtuoso } from 'react-virtuoso';
import { Search, X } from 'lucide-react';
import { useLedger } from '../../context/useLedger';
import { isRealExpense, isRealIncome } from '../../utils/analytics';
import type { Provider, TransactionData } from '../../utils/types';
import { TransactionDetailModal } from '../ui/TransactionDetailModal';
import { TransactionRow } from '../ui/TransactionRow';

type FlowFilter = 'ALL' | 'OUT' | 'IN' | 'TRANSFER';

export const HistoryView: React.FC = () => {
  const { transactions, preferences, updateTransaction, deleteTransaction } = useLedger();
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
  }, [transactions, query, providerFilter, flowFilter]);

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-24 flex flex-col h-screen">
      <header className="pt-4 pb-3 shrink-0 space-y-3">
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Ledger
          </h1>
          <span className="text-xs text-zinc-500 tabular-nums">
            {filtered.length} of {transactions.length}
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search merchant, ID, category, note..."
            className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#232329] text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
          {(['ALL', 'OUT', 'IN', 'TRANSFER'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFlowFilter(f)}
              className={`px-3 py-1 rounded-lg text-xs font-medium shrink-0 border transition-colors ${
                flowFilter === f
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                  : 'bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-400 border-[#E4E4E0] dark:border-[#232329]'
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
                className={`px-3 py-1 rounded-lg text-xs font-medium shrink-0 border transition-colors ${
                  providerFilter === prov
                    ? 'bg-emerald-600 text-white border-transparent'
                    : 'bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-400 border-[#E4E4E0] dark:border-[#232329]'
                }`}
              >
                {prov.replace('_', ' ')}
              </button>
            ))}
        </div>
      </header>

      <div className="fintech-card flex-1 min-h-0 overflow-hidden mb-4">
        {filtered.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No matching records
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Try clearing your search or switching filters.
            </p>
          </div>
        ) : (
          <Virtuoso
            style={{ height: '100%' }}
            data={filtered}
            itemContent={(_, tx) => (
              <div className="border-b border-[#E4E4E0] dark:border-[#232329]">
                <TransactionRow
                  tx={tx}
                  hidden={preferences.privacyMode}
                  onSelect={setSelectedTx}
                />
              </div>
            )}
          />
        )}
      </div>

      <TransactionDetailModal
        key={selectedTx?.transactionId || 'none'}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdate={updateTransaction}
        onDelete={deleteTransaction}
      />
    </div>
  );
};
