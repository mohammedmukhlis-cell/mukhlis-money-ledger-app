import { useState } from 'react';
import type { TransactionData } from '../../utils/types';
import { Search } from 'lucide-react';
import { TransactionDetailModal } from '../ui/TransactionDetailModal';
import { useSmsReader } from '../../utils/useSmsReader';

interface HistoryViewProps {
  transactions: TransactionData[];
}

export const HistoryView = ({ transactions }: HistoryViewProps) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'SENT' | 'RECEIVED'>('ALL');
  const [selectedTx, setSelectedTx] = useState<TransactionData | null>(null);
  const { updateTransaction, toggleSoftDelete, renameTransaction } = useSmsReader();

  const filtered = transactions.filter(t => {
    // Exclude deleted by default in HistoryView, or show them? 
    // Usually history shows everything, but deleted should probably be hidden or marked.
    // Let's hide deleted for now to be consistent with "Clean UI", user can see them in Home if toggled.
    if (t.isDeleted) return false;

    const matchesSearch = t.otherParty.toLowerCase().includes(search.toLowerCase()) || 
                          t.transactionId.toLowerCase().includes(search.toLowerCase());
    
    let matchesFilter = true;
    if (filter === 'SENT') {
        matchesFilter = ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type);
    } else if (filter === 'RECEIVED') {
        matchesFilter = ['RECEIVED', 'MANUAL_INCOME'].includes(t.type);
    }
    
    return matchesSearch && matchesFilter;
  }).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  const formatAmount = (amount: number) => {
    return amount.toLocaleString();
  };

  return (
    <div className="pb-24 pt-4 px-4 space-y-4 animate-fade-in min-h-screen bg-gray-50 dark:bg-gray-900">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">History</h2>
      
      <div className="relative">
        <Search className="absolute left-3 top-3 text-gray-400" size={18} />
        <input 
          type="text" 
          placeholder="Search transactions..." 
          className="w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-800 rounded-xl border-none shadow-sm text-sm focus:ring-2 focus:ring-blue-500 dark:text-white"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
        {['ALL', 'SENT', 'RECEIVED'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f as any)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f 
                ? 'bg-blue-600 text-white shadow-md' 
                : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-100 dark:border-gray-700'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
           <div className="text-center py-10 text-gray-400">No transactions found</div>
        ) : (
           filtered.map((t) => {
             const isIncome = ['RECEIVED', 'MANUAL_INCOME'].includes(t.type);
             return (
                <div 
                    key={t.transactionId} 
                    onClick={() => setSelectedTx(t)}
                    className="flex items-center justify-between bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 cursor-pointer active:scale-[0.98] transition"
                >
                    <div className="flex flex-col">
                    <span className="font-semibold text-gray-900 dark:text-white text-sm">
                        {t.userLabel || t.otherParty}
                    </span>
                    <span className="text-xs text-gray-400">{t.timestamp.toLocaleDateString()} • {t.transactionId}</span>
                    {t.category && <span className="text-[10px] text-blue-500 mt-0.5 uppercase font-bold">{t.category}</span>}
                    </div>
                    <div className="text-right">
                    <span className={`block font-bold ${isIncome ? 'text-green-600' : 'text-gray-900 dark:text-white'}`}>
                        {isIncome ? '+' : '-'} {formatAmount(t.amount)}
                    </span>
                    <span className="text-[10px] text-gray-400">{t.provider}</span>
                    </div>
                </div>
             );
           })
        )}
      </div>

      <TransactionDetailModal 
        isOpen={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        onUpdate={updateTransaction}
        onToggleDelete={toggleSoftDelete}
        onRename={renameTransaction}
      />
    </div>
  );
};
