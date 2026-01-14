import { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell, YAxis } from 'recharts';
import type { TransactionData } from '../../utils/types';
import { usePrivacy } from '../../utils/PrivacyContext';
import { Settings as SettingsIcon } from 'lucide-react';
import { BudgetSetupModal } from '../ui/BudgetSetupModal';

interface AnalyticsViewProps {
  transactions: TransactionData[];
}

export const AnalyticsView = ({ transactions }: AnalyticsViewProps) => {
  const [period, setPeriod] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [isBudgetOpen, setIsBudgetOpen] = useState(false);
  const [budgets, setBudgets] = useState<Record<string, string>>({});
  const { isPrivacyMode } = usePrivacy();

  const loadBudgets = () => {
      const saved = localStorage.getItem('monthly_budgets');
      if (saved) setBudgets(JSON.parse(saved));
  };

  useEffect(() => {
      loadBudgets();
  }, []);

  const chartData = useMemo(() => {
    const grouped: Record<string, number> = {};
    
    // Sort transactions by date asc
    const sortedTxns = [...transactions]
      .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    sortedTxns.forEach(t => {
      let key = '';
      const d = t.timestamp;
      
      if (period === 'daily') {
          // Last 14 days logic or just distinct days
          key = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }); 
      } else if (period === 'monthly') {
          key = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
      } else {
          key = d.getFullYear().toString();
      }

      grouped[key] = (grouped[key] || 0) + t.amount;
    });

    // Convert to array and slice
    const result = Object.entries(grouped).map(([name, amount]) => ({ name, amount }));
    
    // If daily, maybe limit to last 14 entries?
    if (period === 'daily') return result.slice(-14);
    if (period === 'monthly') return result.slice(-12);
    return result.slice(-5); // Yearly last 5
  }, [transactions, period]);

  const totalSpent = chartData.reduce((acc, curr) => acc + curr.amount, 0);

  // Category Breakdown (All Time / Period specific? Standard practice is usually period specific, but UI implied general)
  // Let's make category breakdown respect the *current view period* if possible, or just all time for now as per previous logic
  // Actually, previous logic was "All Time". Let's keep it consistent with the "Where your money went" logic.
  
  // Budget Logic: Needs CURRENT MONTH spending regardless of selected chart view
  const currentMonthSpending = useMemo(() => {
      const now = new Date();
      const spending: Record<string, number> = {};
      
      transactions
        .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type))
        .filter(t => t.timestamp.getMonth() === now.getMonth() && t.timestamp.getFullYear() === now.getFullYear())
        .forEach(t => {
           const c = t.category || 'Uncategorized';
           spending[c] = (spending[c] || 0) + t.amount;
        });
      
      return spending;
  }, [transactions]);

  // General Categories for the list
  const categories = useMemo(() => {
     const cat: Record<string, number> = {};
     transactions
       .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type))
       .forEach(t => {
          const c = t.category || 'Uncategorized';
          cat[c] = (cat[c] || 0) + t.amount;
       });
     return Object.entries(cat).sort((a, b) => b[1] - a[1]);
  }, [transactions]);

  const formatAmount = (amount: number) => {
      if (isPrivacyMode) return '****';
      return amount.toLocaleString();
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-lg border border-gray-100 dark:border-gray-700">
          <p className="text-xs text-gray-500 mb-1">{label}</p>
          <p className="text-sm font-bold text-gray-900 dark:text-white">
            KES {formatAmount(payload[0].value)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="pb-24 pt-4 px-4 space-y-6 animate-fade-in min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h2>
        <button onClick={() => setIsBudgetOpen(true)} className="p-2 bg-gray-200 dark:bg-gray-800 rounded-full text-gray-600 dark:text-white">
            <SettingsIcon size={20} />
        </button>
      </div>

      <BudgetSetupModal isOpen={isBudgetOpen} onClose={() => setIsBudgetOpen(false)} onSave={loadBudgets} />

      {/* Period Selector */}
      <div className="flex bg-gray-200 dark:bg-gray-800 p-1 rounded-xl">
        {['daily', 'monthly', 'yearly'].map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p as any)}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
              period === p 
                ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' 
                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Budget Progress (Only show if budgets exist) */}
      {Object.keys(budgets).length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white">Monthly Budgets</h3>
            {Object.entries(budgets).map(([cat, limitStr]) => {
                const limit = parseFloat(limitStr);
                const spent = currentMonthSpending[cat] || 0;
                const percent = Math.min((spent / limit) * 100, 100);
                let color = 'bg-green-500';
                if (spent > limit) color = 'bg-red-500';
                else if (spent > limit * 0.8) color = 'bg-yellow-500';

                return (
                    <div key={cat} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
                        <div className="flex justify-between text-sm font-semibold mb-2 text-gray-900 dark:text-white">
                            <span>{cat}</span>
                            <span>{formatAmount(spent)} / {formatAmount(limit)}</span>
                        </div>
                        <div className="h-2 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${percent}%` }}></div>
                        </div>
                    </div>
                );
            })}
          </div>
      )}

      {/* Recharts Graph */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm h-80 flex flex-col">
        <div className="mb-4">
           <p className="text-xs text-gray-500">Total Spent ({period})</p>
           <h3 className="text-2xl font-black text-gray-900 dark:text-white">KES {formatAmount(totalSpent)}</h3>
        </div>
        
        <div className="flex-1 w-full min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{ fontSize: 10, fill: '#9CA3AF' }} 
                dy={10}
              />
              <YAxis 
                 axisLine={false}
                 tickLine={false}
                 tick={{ fontSize: 10, fill: '#9CA3AF' }}
                 tickFormatter={(value) => `${value/1000}k`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
              <Bar dataKey="amount" radius={[4, 4, 4, 4]}>
                {chartData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={index === chartData.length - 1 ? '#2563EB' : '#93C5FD'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-gray-800 dark:text-white">Where your money went</h3>
        {categories.length === 0 ? (
             <div className="text-center text-gray-400 text-sm py-4">No expense data found</div>
        ) : (
            categories.map(([cat, amount]) => (
            <div key={cat} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                <div className="w-2 h-10 bg-blue-500 rounded-full"></div>
                <div>
                    <p className="font-semibold text-gray-900 dark:text-white text-sm">{cat}</p>
                    <p className="text-xs text-gray-400">{((amount/totalSpent)*100).toFixed(1)}%</p>
                </div>
                </div>
                <p className="font-bold text-gray-900 dark:text-white">- {formatAmount(amount)}</p>
            </div>
            ))
        )}
      </div>
    </div>
  );
};
