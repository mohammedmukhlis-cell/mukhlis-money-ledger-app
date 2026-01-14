import React from 'react';
import type { TransactionData } from '../utils/types';
import { Inbox } from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';

interface TransactionListProps {
  transactions: TransactionData[];
}

export const TransactionList: React.FC<TransactionListProps> = ({ transactions }) => {
  if (transactions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
        <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-full mb-3">
            <Inbox size={32} className="text-gray-400" />
        </div>
        <h3 className="text-gray-900 dark:text-white font-medium mb-1">No transactions yet</h3>
        <p className="text-gray-500 text-sm max-w-xs">Transactions will appear here once you receive SMS messages from M-Pesa or Airtel.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden min-h-[400px]">
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <h3 className="text-gray-700 font-bold">Recent Transactions</h3>
      </div>
      <Virtuoso
        useWindowScroll
        data={transactions}
        itemContent={(_, t) => (
          <div key={t.transactionId} className="border-b border-gray-100 last:border-0 p-4 hover:bg-gray-50 transition">
            <div className="flex justify-between items-center mb-1">
              <span className={`text-xs font-bold px-2 py-0.5 rounded ${getTypeColor(t.type)}`}>
                {t.type.replace('_', ' ')}
              </span>
              <span className="text-xs text-gray-400">
                {t.timestamp.toLocaleDateString()} {t.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <div>
                <p className="font-medium text-gray-800">{t.otherParty}</p>
                <p className="text-xs text-gray-500">{t.provider} - {t.transactionId}</p>
              </div>
              <div className={`font-bold text-lg ${getAmountColor(t.type)}`}>
                {t.type === 'RECEIVED' ? '+' : '-'} {t.amount.toLocaleString()}
              </div>
            </div>
          </div>
        )}
      />
    </div>
  );
};

const getTypeColor = (type: string) => {
  switch (type) {
    case 'RECEIVED': return 'bg-green-100 text-green-800';
    case 'SENT': return 'bg-red-100 text-red-800';
    case 'PAYBILL': return 'bg-orange-100 text-orange-800';
    case 'BUY_GOODS': return 'bg-yellow-100 text-yellow-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getAmountColor = (type: string) => {
  return type === 'RECEIVED' ? 'text-green-600' : 'text-gray-800';
};
