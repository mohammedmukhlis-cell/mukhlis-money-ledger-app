// src/utils/analytics.ts
import type { TransactionData } from './types';
import { startOfMonth, subMonths } from 'date-fns';

export interface SpendingVelocity {
  currentBurnRate: number; // Avg amount spent per day this month
  previousBurnRate: number; // Avg amount spent per day last month
  status: 'low' | 'normal' | 'high';
  percentageChange: number;
}

export const calculateSpendingVelocity = (transactions: TransactionData[]): SpendingVelocity => {
    const now = new Date();
    const currentMonthStart = startOfMonth(now);
    const lastMonthStart = startOfMonth(subMonths(now, 1));
    const daysInCurrentMonth = Math.max(1, now.getDate());
    
    // Filter Expenses Only
    const expenses = transactions.filter(t => 
        ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type)
    );

    // Calculate Totals
    let currentMonthTotal = 0;
    let lastMonthTotal = 0;

    expenses.forEach(t => {
        if (t.timestamp >= currentMonthStart) {
            currentMonthTotal += t.amount;
        } else if (t.timestamp >= lastMonthStart && t.timestamp < currentMonthStart) {
            lastMonthTotal += t.amount;
        }
    });

    const currentBurnRate = currentMonthTotal / daysInCurrentMonth;
    // Last month burn rate (simplified, assuming 30 days for comparable metric or use actual days passed if comparing same day)
    // To compare "apples to apples", let's compare with the average daily spend of the *entire* last month
    const lastMonthBurnRate = lastMonthTotal / 30; 

    let percentageChange = 0;
    if (lastMonthBurnRate > 0) {
        percentageChange = ((currentBurnRate - lastMonthBurnRate) / lastMonthBurnRate) * 100;
    }

    let status: 'low' | 'normal' | 'high' = 'normal';
    if (percentageChange > 20) status = 'high';
    if (percentageChange < -10) status = 'low';

    return {
        currentBurnRate,
        previousBurnRate: lastMonthBurnRate,
        status,
        percentageChange
    };
};

export const detectRecurringBills = (_transactions: TransactionData[]) => {
    // Group by OtherParty + Amount (fuzzy match)
    // TODO: Implement complex logic here later
    // For now, return placeholders
    return [];
};
