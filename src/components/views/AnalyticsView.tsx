import { useState, useMemo, useEffect } from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, YAxis, CartesianGrid } from 'recharts';
import type { TransactionData } from '../../utils/types';
import { Settings as SettingsIcon, Sparkles, TrendingUp, TrendingDown, Plus, Repeat, Calendar } from 'lucide-react';
import { BudgetSetupModal } from '../ui/BudgetSetupModal';
import { calculateDynamicBudgets } from '../../utils/analytics';

interface AnalyticsViewProps {
  transactions: TransactionData[];
}

export const AnalyticsView = ({ transactions }: AnalyticsViewProps) => {
  const [period, setPeriod] = useState<'daily' | 'monthly' | 'yearly'>('monthly');
  const [isBudgetOpen, setIsBudgetOpen] = useState(false);
  const [budgets, setBudgets] = useState<Record<string, string>>({});

  const loadBudgets = () => {
      const saved = localStorage.getItem('monthly_budgets');
      if (saved) setBudgets(JSON.parse(saved));
  };

  useEffect(() => {
      loadBudgets();
  }, []);

  const suggestions = useMemo(() => calculateDynamicBudgets(transactions), [transactions]);

  // Detect Recurring Payments (Ghost Subscriptions)
  const recurringPayments = useMemo(() => {
      const groups: Record<string, TransactionData[]> = {};
      
      transactions
        .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS'].includes(t.type))
        .forEach(t => {
            const exactKey = `${t.otherParty}`;
            if (!groups[exactKey]) groups[exactKey] = [];
            groups[exactKey].push(t);
        });

      return Object.entries(groups)
        .map(([merchant, txns]) => {
            if (txns.length < 2) return null;
            
            const avgAmount = txns.reduce((sum, t) => sum + t.amount, 0) / txns.length;
            const consistent = txns.filter(t => Math.abs(t.amount - avgAmount) / avgAmount < 0.1).length >= 2;
            
            if (!consistent) return null;

            const sorted = txns.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
            return {
                merchant,
                amount: avgAmount,
                lastDate: sorted[0].timestamp,
                count: txns.length
            };
        })
        .filter(Boolean)
        .sort((a, b) => (b?.amount || 0) - (a?.amount || 0))
        .slice(0, 5);
  }, [transactions]);

  const applyBudget = (category: string, amount: number) => {
      const newBudgets = { ...budgets, [category]: amount.toString() };
      localStorage.setItem('monthly_budgets', JSON.stringify(newBudgets));
      setBudgets(newBudgets);
  };

  // Calendar Data
  const calendarData = useMemo(() => {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const dailyFlow: Record<number, number> = {};

      transactions.forEach(t => {
          if (t.timestamp.getMonth() === month && t.timestamp.getFullYear() === year) {
              const day = t.timestamp.getDate();
              const isIncome = ['RECEIVED', 'MANUAL_INCOME', 'WITHDRAW'].includes(t.type);
              const isExpense = ['SENT', 'PAYBILL', 'BUY_GOODS', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type);
              
              if (isIncome) dailyFlow[day] = (dailyFlow[day] || 0) + t.amount;
              if (isExpense) dailyFlow[day] = (dailyFlow[day] || 0) - t.amount;
          }
      });

      return Array.from({ length: daysInMonth }, (_, i) => ({
          day: i + 1,
          net: dailyFlow[i + 1] || 0
      }));
  }, [transactions]);

  // Chart Data (Stacked)
  const chartData = useMemo(() => {
    const grouped: Record<string, Record<string, number>> = {};
    const allCategories = new Set<string>();
    
    const sortedTxns = [...transactions]
      .filter(t => ['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    sortedTxns.forEach(t => {
      let key = '';
      const d = t.timestamp;
      
      if (period === 'daily') {
          key = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }); 
      } else if (period === 'monthly') {
          key = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
      } else {
          key = d.getFullYear().toString();
      }

      if (!grouped[key]) grouped[key] = {};
      const cat = t.category || 'Uncategorized';
      grouped[key][cat] = (grouped[key][cat] || 0) + t.amount;
      allCategories.add(cat);
    });

    const result = Object.entries(grouped).map(([name, cats]) => {
        const item: any = { name, total: 0 };
        Object.entries(cats).forEach(([cat, val]) => {
            item[cat] = val;
            item.total += val;
        });
        return item;
    });
    
    const sliced = period === 'daily' ? result.slice(-14) : (period === 'monthly' ? result.slice(-12) : result.slice(-5));
    return { data: sliced, keys: Array.from(allCategories) };
  }, [transactions, period]);

  const totalSpent = chartData.data.reduce((acc: number, curr: any) => acc + (curr.total || 0), 0);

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
      return amount.toLocaleString();
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'Food': '#F87171',
      'Transport': '#60A5FA',
      'Shopping': '#FBBF24',
      'Entertainment': '#A78BFA',
      'Bills': '#FB923C',
      'Health': '#34D399',
      'Education': '#2DD4BF',
      'Business': '#818CF8',
      'Family': '#F472B6',
      'Uncategorized': '#9CA3AF'
    };
    return colors[category] || '#3B82F6';
  };

  return (
    <div className="pb-24 pt-4 px-4 space-y-6 animate-fade-in min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h2>
        <button onClick={() => setIsBudgetOpen(true)} className="p-2 bg-gray-200 dark:bg-gray-800 rounded-full text-gray-600 dark:text-white">
            <SettingsIcon size={20} />
        </button>
      </div>

      <BudgetSetupModal isOpen={isBudgetOpen} onClose={() => setIsBudgetOpen(false)} onSave={loadBudgets} transactions={transactions} />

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

      {/* Chart Block Moved Here */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm h-80 flex flex-col">
        <div className="mb-4">
           <p className="text-xs text-gray-500">Total Spent ({period})</p>
           <h3 className="text-2xl font-black text-gray-900 dark:text-white">KES {formatAmount(totalSpent)}</h3>
        </div>
        
        <div className="flex-1 w-full min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData.data} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.1} />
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
              <Tooltip 
                contentStyle={{ backgroundColor: '#1f2937', borderColor: '#374151', borderRadius: '12px', color: '#fff' }}
                itemStyle={{ fontSize: '12px' }}
                cursor={{ fill: 'transparent' }} 
              />
              {chartData.keys.map((key) => (
                  <Bar 
                    key={key} 
                    dataKey={key} 
                    stackId="a" 
                    fill={getCategoryColor(key)} 
                    radius={[0, 0, 0, 0]} // Middle bars square
                  />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {suggestions.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
                <Sparkles size={18} className="text-blue-500" />
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">Smart Suggestions</h3>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 hide-scrollbar">
                {suggestions.filter(s => !budgets[s.category]).map((s) => (
                    <div key={s.category} className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-blue-100 dark:border-blue-900/30 min-w-[160px] flex flex-col justify-between">
                        <div>
                            <div className="flex justify-between items-start mb-1">
                                <span className="text-[10px] font-bold text-blue-500 uppercase">{s.category}</span>
                                {s.trend === 'up' ? <TrendingUp size={12} className="text-red-400" /> : <TrendingDown size={12} className="text-green-400" />}
                            </div>
                            <p className="text-sm font-black text-gray-900 dark:text-white">KES {formatAmount(s.suggestedLimit)}</p>
                            <p className="text-[10px] text-gray-400">Based on trends</p>
                        </div>
                        <button 
                            onClick={() => applyBudget(s.category, s.suggestedLimit)}
                            className="mt-3 w-full py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-black flex items-center justify-center gap-1 active:scale-95 transition"
                        >
                            <Plus size={10} /> Add Budget
                        </button>
                    </div>
                ))}
            </div>
          </div>
      )}

      {(recurringPayments && recurringPayments.length > 0) && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
                <Repeat size={18} className="text-purple-500" />
                <h3 className="text-lg font-bold text-gray-800 dark:text-white">Ghost Subscriptions</h3>
            </div>
            <div className="grid grid-cols-1 gap-3">
                {recurringPayments.map((sub: any) => (
                    <div key={sub.merchant} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm flex justify-between items-center border border-purple-50 dark:border-purple-900/20">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center text-purple-600 dark:text-purple-400 font-bold text-xs">
                                {sub.merchant.charAt(0)}
                            </div>
                            <div>
                                <p className="font-bold text-gray-900 dark:text-white text-sm">{sub.merchant}</p>
                                <p className="text-[10px] text-gray-400">Last paid: {sub.lastDate.toLocaleDateString()}</p>
                            </div>
                        </div>
                        <div className="text-right">
                            <p className="font-black text-gray-900 dark:text-white text-sm">KES {formatAmount(sub.amount)}</p>
                            <p className="text-[10px] text-purple-500 font-medium">Likely Monthly</p>
                        </div>
                    </div>
                ))}
            </div>
          </div>
      )}

      {/* Cash Flow Calendar Moved Here */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm">
          <div className="flex items-center gap-2 mb-4">
              <Calendar size={18} className="text-gray-500" />
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Cash Flow (This Month)</h3>
          </div>
          <div className="grid grid-cols-7 gap-2">
              {['S','M','T','W','T','F','S'].map(d => (
                  <div key={d} className="text-center text-[10px] font-bold text-gray-400">{d}</div>
              ))}
              {calendarData.map((d, i) => {
                  let bg = 'bg-gray-100 dark:bg-gray-700';
                  let text = 'text-gray-400 dark:text-gray-500';
                  
                  if (d.net > 0) {
                      bg = 'bg-emerald-100 dark:bg-emerald-900/30';
                      text = 'text-emerald-600 dark:text-emerald-400';
                  } else if (d.net < 0) {
                      bg = 'bg-rose-100 dark:bg-rose-900/30';
                      text = 'text-rose-600 dark:text-rose-400';
                  }

                  return (
                      <div key={i} className={`aspect-square rounded-lg flex items-center justify-center text-xs font-bold ${bg} ${text}`}>
                          {d.day}
                      </div>
                  );
              })}
          </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-lg font-bold text-gray-800 dark:text-white">Where your money went</h3>
        {categories.length === 0 ? (
             <div className="text-center text-gray-400 text-sm py-4">No expense data found</div>
        ) : (
            categories.map(([cat, amount]) => (
            <div key={cat} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm flex items-center justify-between border border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-3">
                <div 
                  className="w-2 h-10 rounded-full" 
                  style={{ backgroundColor: getCategoryColor(cat) }}
                ></div>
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
