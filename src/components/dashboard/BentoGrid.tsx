import React, { useMemo } from 'react';
import { startOfMonth } from 'date-fns';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Receipt, Smartphone } from 'lucide-react';
import { computeAccountBalances, isRealExpense, isRealIncome } from '../../utils/analytics';
import { formatMoney, providerLabel } from '../../utils/formatters';
import type { Provider, SimCard, TransactionData } from '../../utils/types';

interface BentoGridProps {
  transactions: TransactionData[];
  sims: SimCard[];
  isHidden: boolean;
  onTogglePrivacy: () => void;
}

export const BentoGrid: React.FC<BentoGridProps> = ({
  transactions,
  sims,
  isHidden,
  onTogglePrivacy,
}) => {
  const summary = useMemo(() => {
    const account = computeAccountBalances(transactions);
    const monthStart = startOfMonth(new Date());
    let monthIncome = 0;
    let monthExpense = 0;
    let monthFees = 0;

    for (const t of transactions) {
      if (t.timestamp < monthStart) continue;
      const amt = Number.isFinite(t.amount) ? t.amount : 0;
      const fee = Number.isFinite(t.transactionCost) ? (t.transactionCost ?? 0) : 0;
      if (isRealIncome(t)) monthIncome += amt;
      else if (isRealExpense(t)) monthExpense += amt;
      else if (t.type === 'REVERSAL') monthExpense = Math.max(0, monthExpense - amt);
      if (fee > 0) monthFees += fee;
    }

    return { account, monthIncome, monthExpense, monthFees };
  }, [transactions]);

  const { account, monthIncome, monthExpense, monthFees } = summary;
  const currency = account.primaryCurrency;

  const walletEntries = (Object.entries(account.providerBalances) as Array<[Provider, number]>).filter(
    ([, val]) => val !== undefined,
  );

  return (
    <div className="space-y-3 mb-5">
      {/* Main Liquidity Card */}
      <div className="fintech-card p-5">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Net Liquidity
          </span>
          <button
            type="button"
            onClick={onTogglePrivacy}
            className="p-1.5 -mr-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
            aria-label={isHidden ? 'Show balances' : 'Hide balances'}
          >
            {isHidden ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        <p className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 tabular-nums">
          {formatMoney(account.totalLiquidity, currency, isHidden)}
        </p>

        {/* Wallet Breakdown */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar mt-4 pb-0.5">
          {walletEntries.map(([provider, bal]) => (
            <div key={provider} className="fintech-subcard px-3 py-2 shrink-0 min-w-[116px]">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                {providerLabel(provider)}
              </p>
              <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
                {formatMoney(bal, currency, isHidden)}
              </p>
            </div>
          ))}
          <div className="fintech-subcard px-3 py-2 shrink-0 min-w-[116px]">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Cash Withdrawn
            </p>
            <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(account.cashWithdrawn, currency, isHidden)}
            </p>
          </div>
          {sims.map((sim) => (
            <div
              key={`${sim.subId}-${sim.slot}`}
              className="fintech-subcard px-3 py-2 shrink-0 flex items-center gap-2"
            >
              <Smartphone size={13} className="text-zinc-400 shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                  {sim.carrier}
                </p>
                <p className="text-[10px] text-zinc-500">SIM {sim.slot + 1}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Monthly Cashflow Strip */}
        <div className="grid grid-cols-3 gap-2 pt-4 mt-4 border-t border-[#E4E4E0] dark:border-[#232329]">
          <div>
            <p className="text-[11px] text-zinc-500 flex items-center gap-1">
              <ArrowDownLeft size={12} className="text-emerald-600 dark:text-emerald-400" />
              Month In
            </p>
            <p className="text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatMoney(monthIncome, currency, isHidden)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 flex items-center gap-1">
              <ArrowUpRight size={12} className="text-rose-600 dark:text-rose-400" />
              Month Out
            </p>
            <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(monthExpense, currency, isHidden)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500 flex items-center gap-1">
              <Receipt size={12} className="text-zinc-400" />
              Fees
            </p>
            <p className="text-sm font-semibold tabular-nums text-zinc-600 dark:text-zinc-300 mt-0.5">
              {formatMoney(monthFees, currency, isHidden)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
