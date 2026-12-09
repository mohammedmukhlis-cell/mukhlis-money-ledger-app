import React, { useMemo, useState } from 'react';
import { startOfMonth } from 'date-fns';
import { ArrowDownToLine, ArrowRight, HelpCircle, Lock, RefreshCw, SlidersHorizontal, X } from 'lucide-react';
import { useLedger } from '../../context/useLedger';
import { calculateSpendingVelocity, isRealExpense } from '../../utils/analytics';
import { formatMoney } from '../../utils/formatters';
import type { TransactionData } from '../../utils/types';
import { BentoGrid } from '../dashboard/BentoGrid';
import { BudgetSetupModal } from '../ui/BudgetSetupModal';
import { TransactionDetailModal } from '../ui/TransactionDetailModal';
import { TransactionRow } from '../ui/TransactionRow';

interface HomeViewProps {
  onOpenLedger: () => void;
  onOpenGuide: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({ onOpenLedger, onOpenGuide }) => {
  const {
    transactions,
    syncing,
    sims,
    budgets,
    preferences,
    availableUpdate,
    installingUpdate,
    dismissUpdate,
    installAvailableUpdate,
    syncNow,
    updateTransaction,
    deleteTransaction,
    saveBudgets,
    updatePreferences,
    lockApp,
  } = useLedger();

  const [selectedTx, setSelectedTx] = useState<TransactionData | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);

  const velocity = useMemo(() => calculateSpendingVelocity(transactions), [transactions]);

  const budgetProgress = useMemo(() => {
    const entries = Object.entries(budgets).filter(([, limit]) => limit > 0);
    if (entries.length === 0) return [];
    const monthStart = startOfMonth(new Date());
    const spendByCat: Record<string, number> = {};
    for (const t of transactions) {
      if (t.timestamp < monthStart || !isRealExpense(t)) continue;
      const cat = t.category || 'Uncategorized';
      spendByCat[cat] = (spendByCat[cat] || 0) + t.amount;
    }
    return entries
      .map(([category, limit]) => {
        const spent = spendByCat[category] || 0;
        const pct = Math.min(100, Math.round((spent / limit) * 100));
        return { category, spent, limit, pct };
      })
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 4);
  }, [budgets, transactions]);

  const recent = transactions.slice(0, 8);
  const paceSign = velocity.percentageChange > 0 ? '+' : '';
  const paceTone =
    velocity.status === 'high'
      ? 'text-rose-600 dark:text-rose-400'
      : velocity.status === 'low'
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-zinc-500 dark:text-zinc-400';

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-28">
      <header className="flex items-center justify-between py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            The Watcher
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {transactions.length} local record{transactions.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="How to use The Watcher"
            className="p-2 rounded-xl border border-[#E4E4E0] dark:border-[#232329] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60"
          >
            <HelpCircle size={16} />
          </button>
          {preferences.biometricLock && (
            <button
              type="button"
              onClick={lockApp}
              aria-label="Lock app"
              className="p-2 rounded-xl border border-[#E4E4E0] dark:border-[#232329] bg-white dark:bg-[#111114] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60"
            >
              <Lock size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={() => void syncNow(false)}
            disabled={syncing}
            aria-label="Sync SMS"
            className="px-3 py-2 rounded-xl border border-[#E4E4E0] dark:border-[#232329] bg-white dark:bg-[#111114] text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 active:scale-95 transition-transform disabled:opacity-60"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            {syncing ? 'Syncing' : 'Sync'}
          </button>
        </div>
      </header>

      {availableUpdate?.updateAvailable && (
        <div className="fintech-card p-3 mb-4 flex items-center justify-between gap-2 border-emerald-500/30">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Update v{availableUpdate.latestVersion} available
            </p>
            <p className="text-[11px] text-zinc-500 truncate">
              SHA-256 verified APK release ready
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={installingUpdate}
              onClick={() => void installAvailableUpdate()}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-60"
            >
              <ArrowDownToLine size={12} />
              {installingUpdate ? 'Downloading...' : 'Update'}
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              aria-label="Dismiss update"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      <BentoGrid
        transactions={transactions}
        sims={sims}
        isHidden={preferences.privacyMode}
        onTogglePrivacy={() => void updatePreferences({ privacyMode: !preferences.privacyMode })}
      />

      {/* Spending Pace & Budgets */}
      <section className="fintech-card p-4 mb-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Daily Spend Pace</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-lg font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {formatMoney(velocity.currentBurnRate, 'KES', preferences.privacyMode)}/day
              </span>
              {velocity.previousBurnRate > 0 && (
                <span className={`text-xs font-medium tabular-nums ${paceTone}`}>
                  {paceSign}
                  {Math.round(velocity.percentageChange)}% vs last mo
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E4E4E0] dark:border-[#232329] text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800/60"
          >
            <SlidersHorizontal size={13} />
            Budgets
          </button>
        </div>

        {budgetProgress.length > 0 ? (
          <div className="space-y-3 pt-3 border-t border-[#E4E4E0] dark:border-[#232329]">
            {budgetProgress.map((b) => {
              const barColor =
                b.pct >= 95
                  ? 'bg-rose-500'
                  : b.pct >= 75
                    ? 'bg-amber-500'
                    : 'bg-zinc-900 dark:bg-zinc-100';
              return (
                <div key={b.category}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {b.category}
                    </span>
                    <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                      {formatMoney(b.spent, 'KES', preferences.privacyMode)} /{' '}
                      {formatMoney(b.limit, 'KES', preferences.privacyMode)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-zinc-500 pt-2.5 border-t border-[#E4E4E0] dark:border-[#232329]">
            No monthly budgets set yet. Tap Budgets to cap any category.
          </p>
        )}
      </section>

      {/* Recent Transactions */}
      <section className="fintech-card overflow-hidden">
        <div className="px-4 py-3 flex items-center justify-between border-b border-[#E4E4E0] dark:border-[#232329]">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Recent Activity
          </h2>
          {transactions.length > 8 && (
            <button
              type="button"
              onClick={onOpenLedger}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-1"
            >
              See all
              <ArrowRight size={13} />
            </button>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No transactions recorded yet
            </p>
            <p className="text-xs text-zinc-500 mt-1">
              Tap Sync above to scan financial SMS messages, or tap + to add one manually.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E4E4E0] dark:divide-[#232329]">
            {recent.map((tx) => (
              <TransactionRow
                key={tx.transactionId}
                tx={tx}
                hidden={preferences.privacyMode}
                onSelect={setSelectedTx}
              />
            ))}
          </div>
        )}
      </section>

      <TransactionDetailModal
        key={selectedTx?.transactionId || 'none'}
        transaction={selectedTx}
        onClose={() => setSelectedTx(null)}
        onUpdate={updateTransaction}
        onDelete={deleteTransaction}
      />

      <BudgetSetupModal
        open={budgetModalOpen}
        initialBudgets={budgets}
        onSave={saveBudgets}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
};
