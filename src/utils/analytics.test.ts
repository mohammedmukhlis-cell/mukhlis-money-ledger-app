import { describe, expect, it } from 'vitest';
import {
  calculateDynamicBudgets,
  calculateFeeSummary,
  calculateSpendingVelocity,
  computeAccountBalances,
  detectRecurringBills,
  isRealExpense,
} from './analytics';
import type { TransactionData } from './types';

const makeTx = (overrides: Partial<TransactionData>): TransactionData => ({
  transactionId: `ID_${Math.random()}`,
  provider: 'MPESA',
  type: 'BUY_GOODS',
  amount: 500,
  currency: 'KES',
  otherParty: 'Merchant',
  timestamp: new Date('2026-01-15T10:00:00Z'),
  rawMessage: 'sample',
  transactionCost: 0,
  ...overrides,
});

describe('analytics', () => {
  it('handles December-to-January year boundaries chronologically in calculateDynamicBudgets', () => {
    const now = new Date('2026-01-20T12:00:00Z');
    const txns: TransactionData[] = [
      makeTx({ category: 'Utilities', amount: 1000, timestamp: new Date('2025-12-10T10:00:00Z') }),
      makeTx({ category: 'Utilities', amount: 3000, timestamp: new Date('2026-01-10T10:00:00Z') }),
    ];
    const budgets = calculateDynamicBudgets(txns, now);
    expect(budgets).toHaveLength(1);
    expect(budgets[0].avgSpend).toBe(2000);
    expect(budgets[0].trend).toBe('up');
    expect(budgets[0].suggestedLimit).toBe(2200);
  });

  it('uses real days in previous month and offsets reversals in calculateSpendingVelocity', () => {
    const now = new Date('2026-02-10T12:00:00Z'); // Jan has 31 days
    const txns: TransactionData[] = [
      makeTx({ amount: 3100, timestamp: new Date('2026-01-15T10:00:00Z') }),
      makeTx({ amount: 2500, timestamp: new Date('2026-02-05T10:00:00Z') }),
      makeTx({ type: 'REVERSAL', amount: 500, timestamp: new Date('2026-02-06T10:00:00Z') }),
    ];
    const vel = calculateSpendingVelocity(txns, now);
    expect(vel.previousBurnRate).toBeCloseTo(100, 2);
    expect(vel.currentBurnRate).toBeCloseTo(200, 2); // (2500 - 500) / 10 days
    expect(vel.status).toBe('high');
  });

  it('detects monthly merchant bills while filtering out impulse visits and P2P transfers', () => {
    const txns: TransactionData[] = [
      makeTx({ otherParty: 'Zuku Fiber', type: 'PAYBILL', amount: 4000, timestamp: new Date('2026-01-05T10:00:00Z') }),
      makeTx({ otherParty: 'Zuku Fiber', type: 'PAYBILL', amount: 4000, timestamp: new Date('2026-02-05T10:00:00Z') }),
      makeTx({ otherParty: 'Corner Shop', type: 'BUY_GOODS', amount: 200, timestamp: new Date('2026-02-01T10:00:00Z') }),
      makeTx({ otherParty: 'Corner Shop', type: 'BUY_GOODS', amount: 250, timestamp: new Date('2026-02-02T10:00:00Z') }),
      makeTx({ otherParty: 'John Doe', type: 'SENT', amount: 1500, timestamp: new Date('2026-01-05T10:00:00Z') }),
      makeTx({ otherParty: 'John Doe', type: 'SENT', amount: 1500, timestamp: new Date('2026-02-05T10:00:00Z') }),
    ];
    const bills = detectRecurringBills(txns);
    expect(bills).toHaveLength(1);
    expect(bills[0].name).toBe('Zuku Fiber');
    expect(bills[0].cadenceDays).toBe(31);
  });

  it('tracks Cash Withdrawn as spent without adding it to Net Liquidity and summarizes fees', () => {
    const now = new Date('2026-12-09T10:00:00Z');
    const withdrawTx = makeTx({
      type: 'WITHDRAW',
      amount: 2000,
      balance: 8000,
      transactionCost: 29,
      timestamp: now,
    });
    const oldWithdrawTx = makeTx({
      type: 'WITHDRAW',
      amount: 5000,
      balance: 10000,
      timestamp: new Date('2026-11-15T10:00:00Z'),
    });

    expect(isRealExpense(withdrawTx)).toBe(true);

    const balances = computeAccountBalances([oldWithdrawTx, withdrawTx], now);
    expect(balances.providerBalances.MPESA).toBe(8000);
    expect(balances.cashWithdrawn).toBe(2000);
    expect(balances.totalLiquidity).toBe(8000);

    const fees = calculateFeeSummary([withdrawTx], now);
    expect(fees.currentMonthFees).toBe(29);
    expect(fees.allTimeFees).toBe(29);
  });
});
