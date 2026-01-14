import { useMemo, useState } from 'react';
import type { TransactionData } from '../../utils/types';
import { RefreshCw, Eye, EyeOff, Search, Bell, X } from 'lucide-react';
import { usePrivacy } from '../../utils/PrivacyContext';
import { toast } from 'sonner';
import { BentoGrid } from '../dashboard/BentoGrid';
import { SpendingPulse } from '../dashboard/SpendingPulse';
import { calculateSpendingVelocity } from '../../utils/analytics';

interface HomeViewProps {
  transactions: TransactionData[];
  onRefresh: () => void;
}

export const HomeView = ({ transactions, onRefresh }: HomeViewProps) => {
  const { isPrivacyMode, togglePrivacyMode } = usePrivacy();
  const [searchQuery, setSearchQuery] = useState('');

  const handleRefresh = () => {
    onRefresh();
    toast.success('Syncing messages...');
  };

  // 1. Filter Transactions based on Search
  const filteredTransactions = useMemo(() => {
      if (!searchQuery.trim()) return transactions;
      const lowerQuery = searchQuery.toLowerCase();
      return transactions.filter(t => 
          t.otherParty.toLowerCase().includes(lowerQuery) || 
          t.amount.toString().includes(lowerQuery) ||
          (t.category && t.category.toLowerCase().includes(lowerQuery)) ||
          t.transactionId.toLowerCase().includes(lowerQuery)
      );
  }, [transactions, searchQuery]);

  // 2. Group filtered transactions by Date
  const groupedTransactions = useMemo(() => {
      const groups: Record<string, TransactionData[]> = {};
      
      filteredTransactions.forEach(t => {
          const dateKey = t.timestamp.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
          if (!groups[dateKey]) groups[dateKey] = [];
          groups[dateKey].push(t);
      });
      
      return Object.entries(groups).sort((a, b) => {
          return b[1][0].timestamp.getTime() - a[1][0].timestamp.getTime();
      });
  }, [filteredTransactions]);

  // 3. Analytics
  const velocity = useMemo(() => calculateSpendingVelocity(transactions), [transactions]);

  const formatAmount = (amount: number) => {
      if (isPrivacyMode) return '****';
      return amount.toLocaleString();
  };

  const getGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 12) return "Good morning";
      if (hour < 18) return "Good afternoon";
      return "Good evening";
  };

  return (
    <div className="min-h-screen pb-24 relative overflow-hidden">
      {/* Background Pulse based on Analytics */}
      <SpendingPulse velocity={velocity.status} />

      {/* Header */}
      <header className="px-6 pt-12 pb-6 flex justify-between items-center z-10 relative">
        <div>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-0.5">{getGreeting()},</p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Overview</h1>
        </div>
        <div className="flex items-center gap-3">
             <button onClick={togglePrivacyMode} className="p-2.5 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md rounded-full text-gray-700 dark:text-gray-200 shadow-sm border border-white/20">
                {isPrivacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
            <button onClick={handleRefresh} className="p-2.5 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md rounded-full text-gray-700 dark:text-gray-200 shadow-sm border border-white/20 active:rotate-180 transition-transform duration-500">
                <RefreshCw size={18} />
            </button>
            <button className="p-2.5 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md rounded-full text-gray-700 dark:text-gray-200 shadow-sm border border-white/20">
                <Bell size={18} />
            </button>
        </div>
      </header>

      <main className="px-4 space-y-6 z-10 relative">
        {/* Search Bar */}
        <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search (e.g., 'KFC', 'Sent', '500')..." 
                className="w-full bg-white dark:bg-gray-800 pl-11 pr-10 py-3 rounded-2xl border-none shadow-sm text-sm focus:ring-2 focus:ring-blue-500/20 focus:outline-none placeholder-gray-400 text-gray-700 dark:text-gray-200"
            />
            {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 p-1">
                    <X size={16} />
                </button>
            )}
        </div>

        {/* Bento Grid - Hide when searching to focus on results */}
        {!searchQuery && <BentoGrid transactions={transactions} />}

        {/* Transactions List */}
        <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 px-2">
                {searchQuery ? 'Search Results' : 'Recent Activity'}
            </h3>
            
            {groupedTransactions.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <p>No transactions found.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {groupedTransactions.slice(0, searchQuery ? 50 : 5).map(([date, txns]) => (
                        <div key={date}>
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-2 sticky top-0 bg-gray-50/90 dark:bg-gray-900/90 backdrop-blur-sm py-2 z-10">{date}</h4>
                            <div className="bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                                {txns.map((t) => {
                                    const isIncome = ['RECEIVED', 'MANUAL_INCOME'].includes(t.type);
                                    return (
                                        <div key={t.transactionId} className="p-4 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-700/50 transition">
                                            <div className="flex items-center gap-4">
                                                {/* Brand Avatar / Icon */}
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                                                    isIncome ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                                                }`}>
                                                    {t.otherParty ? t.otherParty.charAt(0).toUpperCase() : '?'}
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold text-gray-900 dark:text-white text-sm line-clamp-1">{t.otherParty}</span>
                                                    <span className="text-xs text-gray-500 capitalize">{t.category || t.type.replace('_', ' ').toLowerCase()}</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className={`block font-bold text-sm ${isIncome ? 'text-green-600' : 'text-gray-900 dark:text-white'}`}>
                                                    {isIncome ? '+' : '-'} {formatAmount(t.amount)}
                                                </span>
                                                <span className="text-[10px] text-gray-400">{t.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
      </main>
    </div>
  );
};