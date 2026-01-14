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

export interface SuggestedBudget {
    category: string;
    suggestedLimit: number;
    avgSpend: number;
    trend: 'up' | 'down' | 'stable';
}

export const calculateDynamicBudgets = (transactions: TransactionData[]): SuggestedBudget[] => {
    const expenses = transactions.filter(t => 
        ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type)
    );

    const now = new Date();
    const threeMonthsAgo = subMonths(now, 3);
    
    // Group by Month and Category
    const categorySpendByMonth: Record<string, Record<number, number>> = {};
    const cats = new Set<string>();

    expenses.forEach(t => {
        if (t.timestamp >= threeMonthsAgo) {
            const cat = t.category || 'Uncategorized';
            const month = t.timestamp.getMonth();
            cats.add(cat);
            
            if (!categorySpendByMonth[cat]) categorySpendByMonth[cat] = {};
            categorySpendByMonth[cat][month] = (categorySpendByMonth[cat][month] || 0) + t.amount;
        }
    });

    const suggestions: SuggestedBudget[] = Array.from(cats).map(cat => {
        const monthlySpends = Object.values(categorySpendByMonth[cat]);
        const total = monthlySpends.reduce((a, b) => a + b, 0);
        const avg = total / 3; // Average of last 3 months
        
        // Simple trend analysis
        const months = Object.keys(categorySpendByMonth[cat]).map(Number).sort();
        let trend: 'up' | 'down' | 'stable' = 'stable';
        if (months.length >= 2) {
            const last = categorySpendByMonth[cat][months[months.length-1]];
            const prev = categorySpendByMonth[cat][months[months.length-2]];
            if (last > prev * 1.1) trend = 'up';
            else if (last < prev * 0.9) trend = 'down';
        }

        return {
            category: cat,
            avgSpend: avg,
            suggestedLimit: Math.ceil((avg * 1.1) / 100) * 100, // Avg + 10% buffer, rounded up
            trend
        };
    });

    return suggestions.sort((a, b) => b.avgSpend - a.avgSpend);
};

export const detectRecurringBills = (transactions: TransactionData[]) => {
    const expenses = transactions.filter(t => 
        ['PAYBILL', 'BUY_GOODS', 'AIRTIME'].includes(t.type)
    );

    // Group by OtherParty
    const groups: Record<string, TransactionData[]> = {};
    expenses.forEach(t => {
        if (!groups[t.otherParty]) groups[t.otherParty] = [];
        groups[t.otherParty].push(t);
    });

    return Object.entries(groups)
        .filter(([_name, txns]) => txns.length >= 2) // Must occur at least twice
        .map(([name, txns]) => {
            const avg = txns.reduce((sum, t) => sum + t.amount, 0) / txns.length;
            return {
                name,
                count: txns.length,
                avgAmount: avg,
                lastDate: txns[0].timestamp
            };
        });
};
