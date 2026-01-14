import React from 'react';
import type { TransactionData } from '../utils/types';

interface DashboardProps {
  transactions: TransactionData[];
}

export const Dashboard: React.FC<DashboardProps> = ({ transactions }) => {
  const income = transactions
    .filter(t => t.type === 'RECEIVED')
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = transactions
    .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME'].includes(t.type))
    .reduce((sum, t) => sum + t.amount, 0);
  
  // Balance is tricky without an initial state. 
  // We can try to find the "latest" transaction that has a balance field.
  const sortedByDate = [...transactions].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  const latestBalance = sortedByDate.find(t => t.balance !== undefined)?.balance;
  
  // Fallback balance calculation (income - expense) if no SMS had balance info
  const calculatedBalance = income - expense;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div className="bg-blue-600 text-white rounded-lg p-4 shadow-lg">
        <p className="text-blue-100 text-sm font-medium">Current Balance</p>
        <h2 className="text-2xl font-bold">
            KES {latestBalance !== undefined ? latestBalance.toLocaleString() : calculatedBalance.toLocaleString()}
        </h2>
        <p className="text-xs text-blue-200 mt-1">
            {latestBalance !== undefined ? 'Verified from SMS' : 'Estimated'}
        </p>
      </div>

      <div className="bg-green-500 text-white rounded-lg p-4 shadow-lg">
        <p className="text-green-100 text-sm font-medium">Total Income</p>
        <h2 className="text-2xl font-bold">+ {income.toLocaleString()}</h2>
      </div>

      <div className="bg-red-500 text-white rounded-lg p-4 shadow-lg">
        <p className="text-red-100 text-sm font-medium">Total Expenses</p>
        <h2 className="text-2xl font-bold">- {expense.toLocaleString()}</h2>
      </div>
    </div>
  );
};
