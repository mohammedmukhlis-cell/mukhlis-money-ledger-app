import React, { useMemo } from 'react';
import { eachDayOfInterval, isSameDay, startOfMonth, subDays } from 'date-fns';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff } from 'lucide-react';
import { computeAccountBalances, isRealExpense, isRealIncome } from '../../utils/analytics';
import { getProviderStyle } from '../../utils/categoryMeta';
import { formatCompactMoney, formatMoney, providerLabel } from '../../utils/formatters';
import { useCountUp } from '../../utils/useCountUp';
import type { Provider, TransactionData } from '../../utils/types';
import { Sparkline } from '../ui/Sparkline';

interface BentoGridProps {
  transactions: TransactionData[];
  isHidden: boolean;
  onTogglePrivacy: () => void;
  onOpenSpending?: () => void;
  onOpenHistory?: () => void;
}

export const BentoGrid: React.FC<BentoGridProps> = ({
  transactions,
  isHidden,
  onTogglePrivacy,
  onOpenSpending,
  onOpenHistory,
}) => {
  const summary = useMemo(() => {
    const now = new Date();
    const account = computeAccountBalances(transactions, now);
    const monthStart = startOfMonth(now);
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

    const days14 = eachDayOfInterval({ start: subDays(now, 13), end: now });
    const inSeries = days14.map((day) => {
      let sum = 0;
      for (const t of transactions) {
        if (!isSameDay(t.timestamp, day)) continue;
        if (isRealIncome(t) && Number.isFinite(t.amount)) sum += t.amount;
      }
      return sum;
    });
    const outSeries = days14.map((day) => {
      let sum = 0;
      for (const t of transactions) {
        if (!isSameDay(t.timestamp, day)) continue;
        const amt = Number.isFinite(t.amount) ? t.amount : 0;
        if (isRealExpense(t)) sum += amt;
        else if (t.type === 'REVERSAL') sum = Math.max(0, sum - amt);
      }
      return sum;
    });

    return { account, monthIncome, monthExpense, monthFees, inSeries, outSeries };
  }, [transactions]);

  const { account, monthIncome, monthExpense, monthFees, inSeries, outSeries } = summary;
  const currency = account.primaryCurrency;

  const animatedTotal = useCountUp(account.totalLiquidity, 850);
  const animatedIn = useCountUp(monthIncome, 750);
  const animatedOut = useCountUp(monthExpense, 750);
  const animatedWithdrawn = useCountUp(account.cashWithdrawn, 700);

  // Sort wallets largest-first so the bigger balance sits closer to the main orb
  const walletEntries = useMemo(() => {
    const list = (Object.entries(account.providerBalances) as Array<[Provider, number]>)
      .filter(([, val]) => val !== undefined)
      .sort((a, b) => b[1] - a[1]);

    const maxBal = Math.max(1, ...list.map(([, v]) => Math.max(0, v)));
    return list.map(([provider, bal], idx) => {
      const ratio = Math.sqrt(Math.max(0, bal) / maxBal);
      const size = Math.round(78 + ratio * 30); // 78px .. 108px
      return { provider, bal, size, idx };
    });
  }, [account.providerBalances]);

  const bubbleCoords = (idx: number, total: number): React.CSSProperties => {
    if (total === 1) {
      return { right: '14px', top: '132px', animationDelay: '0.4s' };
    }
    if (idx === 0) {
      return { right: '86px', top: '122px', animationDelay: '0.2s' };
    }
    if (idx === 1) {
      return { right: '4px', top: '174px', animationDelay: '1.1s' };
    }
    return { right: '110px', top: '206px', animationDelay: '1.8s' };
  };

  return (
    <div className="flex flex-col justify-between gap-4">
      {/* Top Row: Total Balance Label + Eye Toggle */}
      <div className="flex items-center justify-between px-1">
        <div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Total Balance</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            M-Pesa, Airtel & bank combined
          </p>
        </div>

        <button
          type="button"
          onClick={onTogglePrivacy}
          className="p-2.5 rounded-2xl glass-card text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
          aria-label={isHidden ? 'Show amounts' : 'Hide amounts'}
        >
          {isHidden ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>

      {/* Organic Orb + Proportional Wallet Bubbles Stage */}
      <div className="relative h-[278px] w-full my-1">
        {/* Main Blue Glowing Orb */}
        <button
          type="button"
          onClick={onTogglePrivacy}
          aria-label="Toggle balance visibility"
          className="orb absolute left-1 top-1 w-[198px] h-[198px] flex flex-col items-center justify-center p-4 text-center active:scale-[0.98] transition-transform"
        >
          <span className="orb-ring" />
          <span className="text-[10px] font-semibold uppercase tracking-widest text-blue-700/80 dark:text-blue-200/80">
            {currency}
          </span>
          <span className="text-[28px] leading-tight font-bold tracking-tight text-slate-950 dark:text-white tabular-nums mt-0.5">
            {isHidden
              ? '••••••'
              : Math.round(animatedTotal).toLocaleString('en-KE')}
          </span>
          <span className="text-[11px] text-slate-600 dark:text-blue-100/70 mt-1">
            Available now
          </span>
        </button>

        {/* Balance-Scaled Wallet Bubbles */}
        {walletEntries.slice(0, 3).map(({ provider, bal, size, idx }) => {
          const style = getProviderStyle(provider);
          const shortName =
            provider === 'AIRTEL_MONEY' ? 'Airtel' : providerLabel(provider);
          return (
            <button
              key={provider}
              type="button"
              onClick={onOpenHistory}
              style={{
                width: `${size}px`,
                height: `${size}px`,
                ...bubbleCoords(idx, walletEntries.length),
              }}
              className="bubble absolute flex flex-col items-center justify-center px-2 text-center active:scale-95 transition-transform"
            >
              <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 leading-none">
                <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                {shortName}
              </span>
              <span className="text-xs font-bold tabular-nums text-slate-950 dark:text-white mt-1 leading-tight">
                {size < 92
                  ? formatCompactMoney(bal, currency, isHidden)
                  : formatMoney(bal, currency, isHidden)}
              </span>
            </button>
          );
        })}

        {walletEntries.length === 0 && (
          <div
            style={{ width: '96px', height: '96px', right: '18px', top: '148px' }}
            className="bubble absolute flex flex-col items-center justify-center px-2 text-center"
          >
            <span className="text-[10px] font-medium text-slate-500">Wallets</span>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
              Tap Sync
            </span>
          </div>
        )}
      </div>

      {/* Cash Withdrawn Capsule (Counted as spent, not balance) */}
      <button
        type="button"
        onClick={onOpenHistory}
        className="w-full glass-card rounded-full px-5 py-3 flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
      >
        <div className="flex items-center gap-2.5 text-left">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight">
              Cash Withdrawn
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              This month · counted as spent
            </p>
          </div>
        </div>
        <span className="text-sm font-bold tabular-nums text-slate-950 dark:text-white">
          {formatMoney(Math.round(animatedWithdrawn), currency, isHidden)}
        </span>
      </button>

      {/* Side-by-Side Money In & Money Out Cards with Trend Lines */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenSpending}
          className="glass-card p-3.5 text-left active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <ArrowDownLeft size={14} />
              Money In
            </span>
            <span className="text-[10px] text-slate-400">This mo</span>
          </div>
          <p className="text-lg font-bold tabular-nums text-slate-950 dark:text-white mt-1.5">
            {formatMoney(Math.round(animatedIn), currency, isHidden)}
          </p>
          <Sparkline
            values={inSeries}
            stroke="#10b981"
            fill="rgba(16, 185, 129, 0.16)"
            className="w-full h-7 mt-2"
          />
        </button>

        <button
          type="button"
          onClick={onOpenSpending}
          className="glass-card p-3.5 text-left active:scale-[0.98] transition-transform"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-1">
              <ArrowUpRight size={14} />
              Money Out
            </span>
            <span className="text-[10px] text-slate-400">This mo</span>
          </div>
          <p className="text-lg font-bold tabular-nums text-slate-950 dark:text-white mt-1.5">
            {formatMoney(Math.round(animatedOut), currency, isHidden)}
          </p>
          <Sparkline
            values={outSeries}
            stroke="#f43f5e"
            fill="rgba(244, 63, 94, 0.16)"
            className="w-full h-7 mt-2"
          />
        </button>
      </div>

      {monthFees > 0 && (
        <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
          Includes {formatMoney(monthFees, currency, isHidden)} in transaction fees this month · Swipe left for details
        </p>
      )}
    </div>
  );
};
