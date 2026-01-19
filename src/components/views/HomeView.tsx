import { useMemo, useState } from 'react';
import type { TransactionData } from '../../utils/types';
import { RefreshCw, Search, X, Eye, EyeOff, Download, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { BentoGrid } from '../dashboard/BentoGrid';
import { SpendingPulse } from '../dashboard/SpendingPulse';
import { calculateSpendingVelocity } from '../../utils/analytics';
import { TransactionDetailModal } from '../ui/TransactionDetailModal';

interface HomeViewProps {
  transactions: TransactionData[];
  onRefresh: () => void;
  onUpdate: (tx: TransactionData) => Promise<void>;
  onToggleDelete: (id: string, isDeleted: boolean) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
}

export const HomeView = ({ transactions, onRefresh, onUpdate, onToggleDelete, onRename }: HomeViewProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTx, setSelectedTx] = useState<TransactionData | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [filterMode, setFilterMode] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

  const handleRefresh = () => {
    onRefresh();
    toast.success('Syncing messages...');
  };

  const filteredTransactions = useMemo(() => {
      let filtered = transactions;

      // 1. Hidden Filter
      if (!showHidden) {
          filtered = filtered.filter(t => !t.isDeleted);
      }

      // 2. Search Filter
      if (searchQuery.trim()) {
          const lowerQuery = searchQuery.toLowerCase();
          filtered = filtered.filter(t => 
              t.otherParty.toLowerCase().includes(lowerQuery) || 
              t.amount.toString().includes(lowerQuery) ||
              (t.category && t.category.toLowerCase().includes(lowerQuery)) ||
              t.transactionId.toLowerCase().includes(lowerQuery) ||
              (t.userLabel && t.userLabel.toLowerCase().includes(lowerQuery))
          );
      }

      // 3. Type Filter
      if (filterMode === 'INCOME') {
          filtered = filtered.filter(t => ['RECEIVED', 'MANUAL_INCOME'].includes(t.type));
      } else if (filterMode === 'EXPENSE') {
          filtered = filtered.filter(t => !['RECEIVED', 'MANUAL_INCOME'].includes(t.type));
      }

      return filtered;
  }, [transactions, searchQuery, showHidden, filterMode]);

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

  const velocity = useMemo(() => calculateSpendingVelocity(transactions), [transactions]);

  const handleExport = () => {
      // CSV Export
      const headers = ['ID', 'Date', 'Type', 'Provider', 'Amount', 'Other Party', 'Category', 'User Label', 'Status'];
      const rows = filteredTransactions.map(t => [
          t.transactionId,
          t.timestamp.toISOString(),
          t.type,
          t.provider,
          t.amount,
          t.otherParty,
          t.category || '',
          t.userLabel || '',
          t.isDeleted ? 'Deleted' : 'Active'
      ]);
      
      const csvContent = "data:text/csv;charset=utf-8," 
          + headers.join(",") + "\n" 
          + rows.map(e => e.join(",")).join("\n");
          
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `the_watcher_export_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Exported to CSV");
  };

  const getGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 12) return "Good morning";
      if (hour < 18) return "Good afternoon";
      return "Good evening";
  };

  return (
    <div className="min-h-screen pb-24 relative overflow-hidden bg-gray-50/50 dark:bg-gray-900/50">
      <SpendingPulse velocity={velocity.status} />

      {/* Header */}
      <header className="px-6 pt-12 pb-6 flex justify-between items-center z-10 relative">
        <div>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-0.5">{getGreeting()},</p>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">The Watcher<span className="text-blue-500 text-xs align-top">.int</span></h1>
        </div>
        <div className="flex items-center gap-3">
             <button onClick={() => setShowHidden(!showHidden)} className={`p-2.5 rounded-full shadow-sm border border-white/20 transition-all ${showHidden ? 'bg-blue-100 text-blue-600' : 'bg-white/50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-200'}`}>
                {showHidden ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
            <button onClick={handleExport} className="p-2.5 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md rounded-full text-gray-700 dark:text-gray-200 shadow-sm border border-white/20 active:scale-95 transition-all">
                <Download size={18} />
            </button>
            <button onClick={handleRefresh} className="p-2.5 bg-white/50 dark:bg-gray-800/50 backdrop-blur-md rounded-full text-gray-700 dark:text-gray-200 shadow-sm border border-white/20 active:rotate-180 transition-transform duration-500">
                <RefreshCw size={18} />
            </button>
        </div>
      </header>

      <main className="px-4 space-y-6 z-10 relative">
        
        {/* Search & Filter Bar */}
        <div className="flex gap-2">
            <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                <input 
                    type="text" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search transactions..." 
                    className="w-full bg-white dark:bg-gray-800 pl-11 pr-10 py-3 rounded-2xl border-none shadow-sm text-sm focus:ring-2 focus:ring-blue-500/20 focus:outline-none placeholder-gray-400 text-gray-700 dark:text-gray-200"
                />
                {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 p-1">
                        <X size={16} />
                    </button>
                )}
            </div>
            <button 
                onClick={() => setFilterMode(prev => prev === 'ALL' ? 'EXPENSE' : prev === 'EXPENSE' ? 'INCOME' : 'ALL')}
                className="bg-white dark:bg-gray-800 px-4 rounded-2xl shadow-sm text-gray-600 dark:text-gray-300 flex items-center justify-center font-bold text-xs gap-1 min-w-[80px]"
            >
                <Filter size={14} /> {filterMode}
            </button>
        </div>

        {!searchQuery && filterMode === 'ALL' && <BentoGrid transactions={transactions} />}

        {/* Transaction Feed */}
        <div>
            <div className="flex justify-between items-end mb-4 px-2">
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                    {searchQuery ? 'Search Results' : 'Recent Activity'}
                </h3>
                <span className="text-xs text-gray-400 font-medium">
                    {filteredTransactions.length} found
                </span>
            </div>
            
            {groupedTransactions.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <p>No transactions found.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {groupedTransactions.slice(0, searchQuery ? 50 : 10).map(([date, txns]) => (
                        <div key={date}>
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 px-2 sticky top-0 bg-gray-50/90 dark:bg-gray-900/90 backdrop-blur-sm py-2 z-10 flex justify-between">
                                <span>{date}</span>
                                <span className="text-[10px] bg-gray-200 dark:bg-gray-800 px-2 py-0.5 rounded-full text-gray-500">
                                    {txns.length}
                                </span>
                            </h4>
                            <div className="bg-white dark:bg-gray-800 rounded-3xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-700 divide-y divide-gray-100 dark:divide-gray-700">
                                {txns.map((t) => {
                                    const isIncome = ['RECEIVED', 'MANUAL_INCOME'].includes(t.type);
                                    return (
                                        <div 
                                            key={t.transactionId} 
                                            onClick={() => setSelectedTx(t)}
                                            className={`p-4 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-700/50 transition cursor-pointer active:scale-[0.98] ${t.isDeleted ? 'opacity-50 grayscale' : ''}`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${isIncome ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                                                    {t.userLabel ? t.userLabel.charAt(0).toUpperCase() : (t.otherParty ? t.otherParty.charAt(0).toUpperCase() : '?')}
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold text-gray-900 dark:text-white text-sm line-clamp-1">
                                                        {t.userLabel || t.otherParty}
                                                        {t.isDeleted && <span className="ml-2 text-[10px] text-red-500 font-bold border border-red-200 px-1 rounded">DELETED</span>}
                                                    </span>
                                                    <span className="text-xs text-gray-500 capitalize flex items-center gap-1">
                                                        {t.userLabel && <span className="text-blue-500 italic pr-1 border-r border-gray-200 mr-1">{t.otherParty}</span>}
                                                        {t.category || t.type.replace('_', ' ').toLowerCase()}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className={`block font-bold text-sm ${isIncome ? 'text-green-600' : 'text-gray-900 dark:text-white'}`}>
                                                    {isIncome ? '+' : '-'} {t.amount.toLocaleString()}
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

      <TransactionDetailModal 
        isOpen={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        transaction={selectedTx}
        onUpdate={onUpdate}
        onToggleDelete={onToggleDelete}
        onRename={onRename}
      />
    </div>
  );
};
