import React, { useMemo, useState } from 'react';
import {
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfMonth,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  subDays,
  subMonths,
} from 'date-fns';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Check, ChevronRight, Receipt, Repeat, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { useLedger } from '../../context/useLedger';
import {
  calculateDynamicBudgets,
  calculateFeeSummary,
  detectRecurringBills,
  isRealExpense,
  isRealIncome,
} from '../../utils/analytics';
import { getCategoryMeta } from '../../utils/categoryMeta';
import { formatDisplayName, formatMoney, providerLabel } from '../../utils/formatters';
import { BudgetSetupModal } from '../ui/BudgetSetupModal';

type Period = 'THIS_MONTH' | 'LAST_MONTH' | '30D' | '12M';

interface ChartBin {
  label: string;
  out: number;
  in: number;
}

interface AnalyticsViewProps {
  onSelectCategory?: (category: string) => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ onSelectCategory }) => {
  const { transactions, budgets, preferences, saveBudgets } = useLedger();
  const [period, setPeriod] = useState<Period>('THIS_MONTH');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const hidden = preferences.privacyMode;

  const { bins, periodOut, periodIn, categoryBreakdown } = useMemo(() => {
    const now = new Date();
    const chartBins: ChartBin[] = [];

    let rangeStart: Date;
    let rangeEnd: Date = now;

    if (period === 'THIS_MONTH') {
      rangeStart = startOfMonth(now);
      const days = eachDayOfInterval({ start: rangeStart, end: now });
      for (const day of days) {
        let outSum = 0;
        let inSum = 0;
        for (const t of transactions) {
          if (!isSameDay(t.timestamp, day)) continue;
          const amt = Number.isFinite(t.amount) ? t.amount : 0;
          if (isRealExpense(t)) outSum += amt;
          else if (isRealIncome(t)) inSum += amt;
          else if (t.type === 'REVERSAL') outSum = Math.max(0, outSum - amt);
        }
        chartBins.push({
          label: format(day, 'd'),
          out: Math.round(outSum),
          in: Math.round(inSum),
        });
      }
    } else if (period === 'LAST_MONTH') {
      const lastMo = subMonths(now, 1);
      rangeStart = startOfMonth(lastMo);
      rangeEnd = endOfMonth(lastMo);
      const days = eachDayOfInterval({ start: rangeStart, end: rangeEnd });
      for (const day of days) {
        let outSum = 0;
        let inSum = 0;
        for (const t of transactions) {
          if (!isSameDay(t.timestamp, day)) continue;
          const amt = Number.isFinite(t.amount) ? t.amount : 0;
          if (isRealExpense(t)) outSum += amt;
          else if (isRealIncome(t)) inSum += amt;
          else if (t.type === 'REVERSAL') outSum = Math.max(0, outSum - amt);
        }
        chartBins.push({
          label: format(day, 'd'),
          out: Math.round(outSum),
          in: Math.round(inSum),
        });
      }
    } else if (period === '30D') {
      rangeStart = subDays(now, 29);
      rangeStart.setHours(0, 0, 0, 0);
      const days = eachDayOfInterval({ start: rangeStart, end: now });
      for (const day of days) {
        let outSum = 0;
        let inSum = 0;
        for (const t of transactions) {
          if (!isSameDay(t.timestamp, day)) continue;
          const amt = Number.isFinite(t.amount) ? t.amount : 0;
          if (isRealExpense(t)) outSum += amt;
          else if (isRealIncome(t)) inSum += amt;
          else if (t.type === 'REVERSAL') outSum = Math.max(0, outSum - amt);
        }
        chartBins.push({
          label: format(day, 'd'),
          out: Math.round(outSum),
          in: Math.round(inSum),
        });
      }
    } else {
      rangeStart = startOfMonth(subMonths(now, 11));
      const months = eachMonthOfInterval({ start: rangeStart, end: now });
      for (const m of months) {
        let outSum = 0;
        let inSum = 0;
        for (const t of transactions) {
          if (!isSameMonth(t.timestamp, m)) continue;
          const amt = Number.isFinite(t.amount) ? t.amount : 0;
          if (isRealExpense(t)) outSum += amt;
          else if (isRealIncome(t)) inSum += amt;
          else if (t.type === 'REVERSAL') outSum = Math.max(0, outSum - amt);
        }
        chartBins.push({
          label: format(m, 'MMM'),
          out: Math.round(outSum),
          in: Math.round(inSum),
        });
      }
    }

    const catMap: Record<string, number> = {};
    let totalOut = 0;
    let totalIn = 0;
    for (const t of transactions) {
      if (t.timestamp < rangeStart || t.timestamp > rangeEnd) continue;
      const amt = Number.isFinite(t.amount) ? t.amount : 0;
      if (isRealExpense(t)) {
        totalOut += amt;
        const c = t.category || 'Uncategorized';
        catMap[c] = (catMap[c] || 0) + amt;
      } else if (isRealIncome(t)) {
        totalIn += amt;
      } else if (t.type === 'REVERSAL') {
        totalOut = Math.max(0, totalOut - amt);
      }
    }

    const categories = Object.entries(catMap)
      .map(([category, amount]) => ({
        category,
        amount,
        share: totalOut > 0 ? Math.round((amount / totalOut) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      bins: chartBins,
      periodOut: totalOut,
      periodIn: totalIn,
      categoryBreakdown: categories,
    };
  }, [transactions, period]);

  const feeSummary = useMemo(() => calculateFeeSummary(transactions), [transactions]);
  const recurringBills = useMemo(() => detectRecurringBills(transactions), [transactions]);
  const suggestedBudgets = useMemo(
    () => calculateDynamicBudgets(transactions).slice(0, 5),
    [transactions],
  );

  const budgetProgress = useMemo(() => {
    const entries = Object.entries(budgets).filter(([, limit]) => limit > 0);
    if (entries.length === 0) return [];
    const monthStart = startOfMonth(new Date());
    const spentByCategory: Record<string, number> = {};
    for (const t of transactions) {
      if (t.timestamp < monthStart || !isRealExpense(t)) continue;
      const cat = t.category || 'Uncategorized';
      spentByCategory[cat] = (spentByCategory[cat] || 0) + (Number.isFinite(t.amount) ? t.amount : 0);
    }
    return entries.map(([category, limit]) => {
      const spent = spentByCategory[category] || 0;
      const pct = Math.min(100, Math.round((spent / limit) * 100));
      return { category, spent, limit, pct };
    });
  }, [budgets, transactions]);

  const netDiff = periodIn - periodOut;

  const applySuggestedBudget = async (category: string, limit: number) => {
    await saveBudgets({ ...budgets, [category]: limit });
    toast.success(`Monthly cap set for ${category}`);
  };

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-28 space-y-4 animate-view">
      <header className="pt-4 space-y-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
            Spending
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Where your money comes from and goes
          </p>
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl glass-card">
          {(
            [
              { id: 'THIS_MONTH', label: 'This Mo' },
              { id: 'LAST_MONTH', label: 'Last Mo' },
              { id: '30D', label: '30 Days' },
              { id: '12M', label: '1 Year' },
            ] as const
          ).map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setPeriod(id)}
              className={`py-1.5 rounded-xl text-xs font-semibold transition-all ${
                period === id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Cashflow Chart Card */}
      <section className="glass-card p-4">
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Money Out
            </p>
            <p className="text-xl font-bold tabular-nums text-slate-950 dark:text-white mt-0.5">
              {formatMoney(periodOut, 'KES', hidden)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-end gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Money In
            </p>
            <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatMoney(periodIn, 'KES', hidden)}
            </p>
          </div>
        </div>

        {(periodIn > 0 || periodOut > 0) && (
          <div
            className={`mb-3 px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 ${
              netDiff >= 0
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/14 text-amber-700 dark:text-amber-300'
            }`}
          >
            {netDiff >= 0
              ? `Saved ${formatMoney(netDiff, 'KES', hidden)} during this period`
              : `Spent ${formatMoney(Math.abs(netDiff), 'KES', hidden)} more than received`}
          </div>
        )}

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bins} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={period === '12M' ? 0 : 4}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                contentStyle={{
                  backgroundColor: '#131620',
                  borderColor: 'rgba(255,255,255,0.1)',
                  borderRadius: '14px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(value: number | string | undefined, name: string | undefined) => [
                  formatMoney(Number(value || 0), 'KES', hidden),
                  name === 'out' ? 'Spent' : 'Received',
                ]}
              />
              <Bar dataKey="out" fill="#f43f5e" radius={[5, 5, 0, 0]} maxBarSize={16} />
              <Bar dataKey="in" fill="#10b981" radius={[5, 5, 0, 0]} maxBarSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Monthly Budgets Card */}
      <section className="glass-card p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Monthly Spending Limits
            </h2>
            <p className="text-[11px] text-slate-500">
              Track how close you are to your monthly budget per category
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBudgetModalOpen(true)}
            className="px-3 py-1.5 rounded-xl glass-subcard text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
          >
            <SlidersHorizontal size={13} />
            Budgets
          </button>
        </div>

        {budgetProgress.length > 0 ? (
          <div className="space-y-3 pt-2.5 mt-2 border-t border-slate-200/70 dark:border-white/[0.08]">
            {budgetProgress.map((b) => {
              const barColor =
                b.pct >= 95
                  ? 'bg-rose-500'
                  : b.pct >= 75
                    ? 'bg-amber-500'
                    : getCategoryMeta(b.category).barClass;
              return (
                <div key={b.category}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {b.category}
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400">
                      {formatMoney(b.spent, 'KES', hidden)} / {formatMoney(b.limit, 'KES', hidden)}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${b.pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-500 mt-1">
            No caps set yet. Tap <strong>Budgets</strong> above to set a monthly cap or apply one of the ideas below.
          </p>
        )}
      </section>

      {/* Tappable Category Breakdown */}
      <section className="glass-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Where Your Money Went
            </h2>
            <p className="text-[11px] text-slate-500">Tap any category to see its transactions</p>
          </div>
        </div>

        {categoryBreakdown.length === 0 ? (
          <p className="text-xs text-slate-500 py-2">No spending recorded in this period.</p>
        ) : (
          <div className="space-y-3">
            {categoryBreakdown.slice(0, 8).map((item) => {
              const meta = getCategoryMeta(item.category);
              const Icon = meta.icon;
              return (
                <button
                  key={item.category}
                  type="button"
                  onClick={() => onSelectCategory?.(item.category)}
                  className="w-full text-left group active:scale-[0.99] transition-transform"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0 ${meta.badgeClass}`}
                      >
                        <Icon size={13} />
                      </span>
                      <span className="truncate">{item.category}</span>
                    </span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-300 flex items-center gap-1 shrink-0 font-medium">
                      {formatMoney(item.amount, 'KES', hidden)} · {item.share}%
                      {onSelectCategory && (
                        <ChevronRight size={13} className="text-slate-400" />
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${meta.barClass}`}
                      style={{ width: `${Math.max(4, item.share)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Fees You Paid */}
      <section className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Receipt size={15} className="text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Fees You Paid
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="glass-subcard p-2.5">
            <p className="text-[11px] text-slate-500">This Month</p>
            <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatMoney(feeSummary.currentMonthFees, 'KES', hidden)}
            </p>
          </div>
          <div className="glass-subcard p-2.5">
            <p className="text-[11px] text-slate-500">Last Month</p>
            <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatMoney(feeSummary.previousMonthFees, 'KES', hidden)}
            </p>
          </div>
          <div className="glass-subcard p-2.5">
            <p className="text-[11px] text-slate-500">All-Time</p>
            <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatMoney(feeSummary.allTimeFees, 'KES', hidden)}
            </p>
          </div>
        </div>
        {feeSummary.byProvider.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {feeSummary.byProvider.map((p) => (
              <span
                key={p.provider}
                className="text-[11px] px-2.5 py-1 rounded-xl glass-subcard text-slate-600 dark:text-slate-300 tabular-nums"
              >
                {providerLabel(p.provider as never)}: {formatMoney(p.total, 'KES', hidden)}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Regular Bills */}
      <section className="glass-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Repeat size={15} className="text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Regular Bills
          </h2>
        </div>
        {recurringBills.length === 0 ? (
          <p className="text-xs text-slate-500">
            Repeat payments like internet, power, or subscriptions will show here automatically.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
            {recurringBills.map((bill) => (
              <div key={bill.name} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {formatDisplayName(bill.name)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Every ~{bill.cadenceDays} days · {bill.count} payments · {bill.category}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                  ~{formatMoney(bill.avgAmount, 'KES', hidden)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Smart Budget Ideas */}
      {suggestedBudgets.length > 0 && (
        <section className="glass-card p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
            Suggested Monthly Limits
          </h2>
          <p className="text-xs text-slate-500 mb-3">
            Based on what you usually spend each month, plus a 10% cushion.
          </p>
          <div className="space-y-2.5">
            {suggestedBudgets.map((s) => {
              const currentCap = budgets[s.category];
              const alreadyApplied = currentCap === s.suggestedLimit;
              return (
                <div
                  key={s.category}
                  className="glass-subcard px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {s.category}
                      {s.trend === 'up' && <TrendingUp size={12} className="text-rose-500" />}
                      {s.trend === 'down' && <TrendingDown size={12} className="text-emerald-500" />}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Usually {formatMoney(s.avgSpend, 'KES', hidden)} → Cap at{' '}
                      {formatMoney(s.suggestedLimit, 'KES', hidden)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyApplied}
                    onClick={() => void applySuggestedBudget(s.category, s.suggestedLimit)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 text-white disabled:opacity-40 flex items-center gap-1 shrink-0"
                  >
                    {alreadyApplied ? (
                      <>
                        <Check size={12} /> Set
                      </>
                    ) : (
                      'Set Limit'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <BudgetSetupModal
        key={budgetModalOpen ? 'open' : 'closed'}
        open={budgetModalOpen}
        initialBudgets={budgets}
        onSave={saveBudgets}
        onClose={() => setBudgetModalOpen(false)}
      />
    </div>
  );
};
