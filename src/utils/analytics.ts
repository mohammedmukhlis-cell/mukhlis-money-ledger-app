import { format, getDaysInMonth, startOfMonth, subMonths } from 'date-fns';
import type { Provider, TransactionData } from './types';

export const EXPENSE_TYPES = new Set([
  'SENT',
  'PAYBILL',
  'BUY_GOODS',
  'POCHI',
  'WITHDRAW',
  'AIRTIME',
  'MANUAL_EXPENSE',
]);

export const INCOME_TYPES = new Set(['RECEIVED', 'DEPOSIT', 'MANUAL_INCOME']);

export const isRealExpense = (tx: TransactionData): boolean =>
  EXPENSE_TYPES.has(tx.type) && !tx.isInternalTransfer;

export const isRealIncome = (tx: TransactionData): boolean =>
  INCOME_TYPES.has(tx.type) && !tx.isInternalTransfer;

const safeNum = (v: number | undefined): number =>
  v !== undefined && Number.isFinite(v) ? v : 0;

export interface SpendingVelocity {
  currentBurnRate: number;
  previousBurnRate: number;
  status: 'low' | 'normal' | 'high';
  percentageChange: number;
}

export const calculateSpendingVelocity = (
  transactions: TransactionData[],
  now: Date = new Date(),
): SpendingVelocity => {
  const currentMonthStart = startOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  const daysInCurrentMonth = Math.max(1, now.getDate());
  const daysInLastMonth = Math.max(1, getDaysInMonth(lastMonthStart));

  let currentMonthTotal = 0;
  let lastMonthTotal = 0;

  for (const t of transactions) {
    const amt = safeNum(t.amount);
    if (isRealExpense(t)) {
      if (t.timestamp >= currentMonthStart) {
        currentMonthTotal += amt;
      } else if (t.timestamp >= lastMonthStart && t.timestamp < currentMonthStart) {
        lastMonthTotal += amt;
      }
    } else if (t.type === 'REVERSAL') {
      if (t.timestamp >= currentMonthStart) {
        currentMonthTotal = Math.max(0, currentMonthTotal - amt);
      } else if (t.timestamp >= lastMonthStart && t.timestamp < currentMonthStart) {
        lastMonthTotal = Math.max(0, lastMonthTotal - amt);
      }
    }
  }

  const currentBurnRate = currentMonthTotal / daysInCurrentMonth;
  const previousBurnRate = lastMonthTotal / daysInLastMonth;

  let percentageChange = 0;
  if (previousBurnRate > 0) {
    percentageChange = ((currentBurnRate - previousBurnRate) / previousBurnRate) * 100;
  }

  let status: 'low' | 'normal' | 'high' = 'normal';
  if (percentageChange > 20) status = 'high';
  if (percentageChange < -10) status = 'low';

  return {
    currentBurnRate,
    previousBurnRate,
    status,
    percentageChange,
  };
};

export interface SuggestedBudget {
  category: string;
  suggestedLimit: number;
  avgSpend: number;
  trend: 'up' | 'down' | 'stable';
}

export const calculateDynamicBudgets = (
  transactions: TransactionData[],
  now: Date = new Date(),
): SuggestedBudget[] => {
  const windowStart = startOfMonth(subMonths(now, 2));
  const categorySpendByMonth: Record<string, Record<string, number>> = {};

  for (const t of transactions) {
    if (!isRealExpense(t)) continue;
    if (t.timestamp < windowStart) continue;
    const cat = t.category || 'Uncategorized';
    const monthKey = format(t.timestamp, 'yyyy-MM');
    if (!categorySpendByMonth[cat]) categorySpendByMonth[cat] = {};
    categorySpendByMonth[cat][monthKey] = (categorySpendByMonth[cat][monthKey] || 0) + safeNum(t.amount);
  }

  return Object.entries(categorySpendByMonth)
    .map(([category, monthlyMap]) => {
      const sortedKeys = Object.keys(monthlyMap).sort();
      const monthlySpends = sortedKeys.map((k) => monthlyMap[k]);
      const total = monthlySpends.reduce((a, b) => a + b, 0);
      const avgSpend = total / Math.max(1, sortedKeys.length);

      let trend: 'up' | 'down' | 'stable' = 'stable';
      if (sortedKeys.length >= 2) {
        const last = monthlyMap[sortedKeys[sortedKeys.length - 1]];
        const prev = monthlyMap[sortedKeys[sortedKeys.length - 2]];
        if (last > prev * 1.1) trend = 'up';
        else if (last < prev * 0.9) trend = 'down';
      }

      return {
        category,
        avgSpend,
        suggestedLimit: Math.max(100, Math.ceil((avgSpend * 1.1) / 100) * 100),
        trend,
      };
    })
    .sort((a, b) => b.avgSpend - a.avgSpend);
};

export interface FeeSummary {
  currentMonthFees: number;
  previousMonthFees: number;
  allTimeFees: number;
  byProvider: Array<{ provider: string; total: number }>;
}

export const calculateFeeSummary = (
  transactions: TransactionData[],
  now: Date = new Date(),
): FeeSummary => {
  const currentMonthStart = startOfMonth(now);
  const lastMonthStart = startOfMonth(subMonths(now, 1));
  let currentMonthFees = 0;
  let previousMonthFees = 0;
  let allTimeFees = 0;
  const providerMap: Record<string, number> = {};

  for (const t of transactions) {
    const fee = safeNum(t.transactionCost);
    if (fee <= 0) continue;
    allTimeFees += fee;
    if (t.timestamp >= currentMonthStart) {
      currentMonthFees += fee;
    } else if (t.timestamp >= lastMonthStart && t.timestamp < currentMonthStart) {
      previousMonthFees += fee;
    }
    const label = t.provider;
    providerMap[label] = (providerMap[label] || 0) + fee;
  }

  const byProvider = Object.entries(providerMap)
    .map(([provider, total]) => ({ provider, total }))
    .sort((a, b) => b.total - a.total);

  return { currentMonthFees, previousMonthFees, allTimeFees, byProvider };
};

export interface RecurringBill {
  name: string;
  count: number;
  avgAmount: number;
  cadenceDays: number;
  lastDate: Date;
  category: string;
}

export const detectRecurringBills = (transactions: TransactionData[]): RecurringBill[] => {
  const groups: Record<string, TransactionData[]> = {};

  for (const t of transactions) {
    if (!['PAYBILL', 'BUY_GOODS', 'POCHI', 'AIRTIME'].includes(t.type)) continue;
    if (t.isInternalTransfer) continue;
    const key = (t.userLabel || t.otherParty).trim().toLowerCase();
    if (!key || key === 'unknown') continue;
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  }

  const bills: RecurringBill[] = [];
  for (const txns of Object.values(groups)) {
    if (txns.length < 2) continue;
    const sorted = [...txns].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const days = (sorted[i].timestamp.getTime() - sorted[i - 1].timestamp.getTime()) / 86_400_000;
      if (days >= 1) gaps.push(days);
    }
    if (gaps.length === 0) continue;

    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    // Filter out erratic daily/impulse store visits (< 6 days average interval or > 45 days)
    if (avgGap < 6 || avgGap > 45) continue;

    const avgAmount = sorted.reduce((sum, t) => sum + safeNum(t.amount), 0) / sorted.length;
    if (avgAmount <= 0) continue;

    const maxDeviation = Math.max(
      ...sorted.map((t) => Math.abs(safeNum(t.amount) - avgAmount) / avgAmount),
    );
    if (maxDeviation > 0.25) continue;

    const latest = sorted[sorted.length - 1];
    bills.push({
      name: latest.userLabel || latest.otherParty,
      count: sorted.length,
      avgAmount,
      cadenceDays: Math.round(avgGap),
      lastDate: latest.timestamp,
      category: latest.category || 'Utilities',
    });
  }

  return bills.sort((a, b) => b.avgAmount - a.avgAmount);
};

export interface AccountBalances {
  providerBalances: Partial<Record<Provider, number>>;
  cashWithdrawn: number;
  totalLiquidity: number;
  primaryCurrency: string;
}

export const computeAccountBalances = (
  transactions: TransactionData[],
  now: Date = new Date(),
): AccountBalances => {
  const providerBalances: Partial<Record<Provider, number>> = {};
  const newestBalanceTs: Partial<Record<Provider, number>> = {};
  const monthStart = startOfMonth(now);
  let cashWithdrawn = 0;

  for (const t of transactions) {
    if (t.balance !== undefined && Number.isFinite(t.balance)) {
      const ts = t.timestamp.getTime();
      const prevTs = newestBalanceTs[t.provider] ?? -1;
      if (ts >= prevTs) {
        newestBalanceTs[t.provider] = ts;
        providerBalances[t.provider] = t.balance;
      }
    }

    if (t.type === 'WITHDRAW' && !t.isInternalTransfer && t.timestamp >= monthStart) {
      cashWithdrawn += safeNum(t.amount);
    }
  }

  const digitalTotal = Object.values(providerBalances).reduce((sum, v) => sum + (v ?? 0), 0);
  const currencyTx = transactions.find((t) => t.currency);

  return {
    providerBalances,
    cashWithdrawn,
    totalLiquidity: digitalTotal,
    primaryCurrency: currencyTx?.currency || 'KES',
  };
};
