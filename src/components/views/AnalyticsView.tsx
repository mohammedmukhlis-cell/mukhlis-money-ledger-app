import React, { useMemo, useState } from 'react';
import {
  eachDayOfInterval,
  eachMonthOfInterval,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  subDays,
  subMonths,
} from 'date-fns';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { Check, Receipt, Repeat, TrendingDown, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { useLedger } from '../../context/useLedger';
import {
  calculateDynamicBudgets,
  calculateFeeSummary,
  detectRecurringBills,
  isRealExpense,
  isRealIncome,
} from '../../utils/analytics';
import { formatMoney, providerLabel } from '../../utils/formatters';

type Period = '7D' | '30D' | '12M';

interface ChartBin {
  label: string;
  out: number;
  in: number;
}

export const AnalyticsView: React.FC = () => {
  const { transactions, budgets, preferences, saveBudgets } = useLedger();
  const [period, setPeriod] = useState<Period>('30D');
  const hidden = preferences.privacyMode;

  const { bins, periodOut, periodIn, categoryBreakdown } = useMemo(() => {
    const now = new Date();
    const chartBins: ChartBin[] = [];

    if (period === '7D' || period === '30D') {
      const start = subDays(now, period === '7D' ? 6 : 29);
      const days = eachDayOfInterval({ start, end: now });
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
          label: period === '7D' ? format(day, 'EEE') : format(day, 'd'),
          out: Math.round(outSum),
          in: Math.round(inSum),
        });
      }
    } else {
      const start = startOfMonth(subMonths(now, 11));
      const months = eachMonthOfInterval({ start, end: now });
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

    const cutoff =
      period === '7D'
        ? subDays(now, 6)
        : period === '30D'
          ? subDays(now, 29)
          : startOfMonth(subMonths(now, 11));
    cutoff.setHours(0, 0, 0, 0);

    const catMap: Record<string, number> = {};
    let totalOut = 0;
    let totalIn = 0;
    for (const t of transactions) {
      if (t.timestamp < cutoff) continue;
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
  const suggestedBudgets = useMemo(() => calculateDynamicBudgets(transactions).slice(0, 5), [transactions]);

  const applySuggestedBudget = async (category: string, limit: number) => {
    await saveBudgets({ ...budgets, [category]: limit });
    toast.success(`Set ${category} budget to ${formatMoney(limit, 'KES')}`);
  };

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-28 space-y-4">
      <header className="flex items-center justify-between pt-4 pb-1">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Insights
          </h1>
          <p className="text-xs text-zinc-500">Spending patterns, fees & recurring bills</p>
        </div>

        <div className="flex p-1 rounded-xl bg-white dark:bg-[#111114] border border-[#E4E4E0] dark:border-[#232329]">
          {(['7D', '30D', '12M'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                period === p
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-500'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </header>

      {/* Cashflow Chart Card */}
      <section className="fintech-card p-4">
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <p className="text-xs text-zinc-500">Out ({period})</p>
            <p className="text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(periodOut, 'KES', hidden)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-zinc-500">In ({period})</p>
            <p className="text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
              {formatMoney(periodIn, 'KES', hidden)}
            </p>
          </div>
        </div>

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bins} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={period === '30D' ? 4 : 0}
                tick={{ fontSize: 10, fill: '#71717a' }}
              />
              <Tooltip
                cursor={{ fill: 'rgba(113, 113, 122, 0.1)' }}
                contentStyle={{
                  backgroundColor: '#111114',
                  borderColor: '#232329',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F4F4F5',
                }}
                formatter={(value: number | string | undefined, name: string | undefined) => [
                  formatMoney(Number(value || 0), 'KES', hidden),
                  name === 'out' ? 'Spent' : 'Received',
                ]}
              />
              <Bar dataKey="out" fill="#3f3f46" radius={[4, 4, 0, 0]} maxBarSize={18} />
              <Bar dataKey="in" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Category Breakdown */}
      <section className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-3">
          Categories ({period})
        </h2>
        {categoryBreakdown.length === 0 ? (
          <p className="text-xs text-zinc-500">No spending in this window.</p>
        ) : (
          <div className="space-y-3">
            {categoryBreakdown.slice(0, 7).map((item) => (
              <div key={item.category}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">
                    {item.category}
                  </span>
                  <span className="tabular-nums text-zinc-500">
                    {formatMoney(item.amount, 'KES', hidden)} · {item.share}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-zinc-900 dark:bg-zinc-200"
                    style={{ width: `${Math.max(4, item.share)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hidden Transaction Fees */}
      <section className="fintech-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Receipt size={15} className="text-zinc-500" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Transaction & Access Fees
          </h2>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="fintech-subcard p-2.5">
            <p className="text-[11px] text-zinc-500">This Month</p>
            <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(feeSummary.currentMonthFees, 'KES', hidden)}
            </p>
          </div>
          <div className="fintech-subcard p-2.5">
            <p className="text-[11px] text-zinc-500">Last Month</p>
            <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(feeSummary.previousMonthFees, 'KES', hidden)}
            </p>
          </div>
          <div className="fintech-subcard p-2.5">
            <p className="text-[11px] text-zinc-500">All-Time</p>
            <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 mt-0.5">
              {formatMoney(feeSummary.allTimeFees, 'KES', hidden)}
            </p>
          </div>
        </div>
        {feeSummary.byProvider.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {feeSummary.byProvider.map((p) => (
              <span
                key={p.provider}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 tabular-nums"
              >
                {providerLabel(p.provider as never)}: {formatMoney(p.total, 'KES', hidden)}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Recurring Bills */}
      <section className="fintech-card p-4">
        <div className="flex items-center gap-2 mb-3">
          <Repeat size={15} className="text-zinc-500" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Detected Recurring Bills
          </h2>
        </div>
        {recurringBills.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Recurring subscriptions and utility bills will appear here once periodic payments are detected.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E4E0] dark:divide-[#232329]">
            {recurringBills.map((bill) => (
              <div key={bill.name} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {bill.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    Every ~{bill.cadenceDays}d · {bill.count} payments · {bill.category}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100 shrink-0">
                  ~{formatMoney(bill.avgAmount, 'KES', hidden)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dynamic Budget Suggestions */}
      {suggestedBudgets.length > 0 && (
        <section className="fintech-card p-4">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">
            Suggested Monthly Caps
          </h2>
          <p className="text-xs text-zinc-500 mb-3">
            Based on your active monthly averages (+10% buffer).
          </p>
          <div className="space-y-2.5">
            {suggestedBudgets.map((s) => {
              const currentCap = budgets[s.category];
              const alreadyApplied = currentCap === s.suggestedLimit;
              return (
                <div
                  key={s.category}
                  className="fintech-subcard px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                      {s.category}
                      {s.trend === 'up' && <TrendingUp size={12} className="text-rose-500" />}
                      {s.trend === 'down' && <TrendingDown size={12} className="text-emerald-500" />}
                    </p>
                    <p className="text-[11px] text-zinc-500 tabular-nums">
                      Avg {formatMoney(s.avgSpend, 'KES', hidden)} → Suggested{' '}
                      {formatMoney(s.suggestedLimit, 'KES', hidden)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyApplied}
                    onClick={() => void applySuggestedBudget(s.category, s.suggestedLimit)}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 disabled:opacity-40 flex items-center gap-1 shrink-0"
                  >
                    {alreadyApplied ? (
                      <>
                        <Check size={12} /> Set
                      </>
                    ) : (
                      'Apply'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
