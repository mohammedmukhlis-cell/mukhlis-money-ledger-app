import React, { useMemo, useState } from 'react';
import { StatCard } from './StatCard';
import { TrendingUp, TrendingDown, Smartphone, ShieldCheck, Wallet, Eye, EyeOff, CreditCard } from 'lucide-react';
import type { TransactionData } from '../../utils/types';

interface BentoGridProps {
  transactions: TransactionData[];
}

export const BentoGrid: React.FC<BentoGridProps> = ({ transactions }) => {
  const [isHidden, setIsHidden] = useState(false);

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    // 1. Calculate Balances per Provider
    const balances: Record<string, number> = {};
    const processedProviders = new Set<string>();

    // Sort by date desc
    const sorted = [...transactions].sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
    
    // Find latest balance for each provider
    sorted.forEach(t => {
        if (!t.isDeleted && t.balance !== undefined && !processedProviders.has(t.provider)) {
            balances[t.provider] = t.balance;
            processedProviders.add(t.provider);
        }
    });

    // Handle Cash (Accumulative)
    // If 'CASH' provider exists, we might want to sum it up manually if no balance field?
    // Current logic assumes 'CASH' transactions might not have 'balance' field but implies wallet.
    // Let's keep the manual cash logic if 'CASH' is not in the balance map
    if (!balances['CASH']) {
        let cash = 0;
        transactions.forEach(t => {
            if (t.isDeleted) return;
            if (t.type === 'WITHDRAW') cash += t.amount;
            else if (t.provider === 'CASH') {
                if (t.type === 'MANUAL_INCOME') cash += t.amount;
                else if (t.type === 'MANUAL_EXPENSE') cash -= t.amount;
            }
        });
        if (cash !== 0) balances['CASH'] = cash;
    }

    const totalBalance = Object.values(balances).reduce((sum, val) => sum + val, 0);

    // 2. Monthly Flows
    let income = 0;
    let expense = 0;
    
    transactions.forEach(t => {
        if (t.isDeleted) return;
        if (t.timestamp.getMonth() === currentMonth && t.timestamp.getFullYear() === currentYear) {
            if (t.type === 'RECEIVED' || t.type === 'MANUAL_INCOME') income += t.amount;
            else if (!['UNKNOWN', 'Balance Check'].includes(t.category || '') && t.type !== 'AIRTIME') { 
                // Exclude transfers? Maybe. For now include all outflows.
                expense += t.amount;
            }
        }
    });

    return {
        income,
        expense,
        balances,
        totalBalance
    };
  }, [transactions]);

  const formatCurrency = (amount: number) => {
      if (isHidden) return '••••••';
      return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(amount);
  };

  const getProviderIcon = (provider: string) => {
      const p = provider.toLowerCase();
      if (p.includes('mpesa')) return <Smartphone size={14} className="text-emerald-400" />;
      if (p.includes('airtel')) return <Smartphone size={14} className="text-rose-400" />;
      if (p.includes('cash')) return <Wallet size={14} className="text-blue-400" />;
      return <CreditCard size={14} className="text-purple-400" />;
  };
  
  const getProviderColor = (provider: string) => {
      const p = provider.toLowerCase();
      if (p.includes('mpesa')) return 'bg-emerald-500/20';
      if (p.includes('airtel')) return 'bg-rose-500/20';
      if (p.includes('cash')) return 'bg-blue-500/20';
      return 'bg-purple-500/20';
  };

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {/* Main Liquidity Card */}
      <div className="col-span-2 bg-gradient-to-br from-gray-900 to-gray-800 rounded-[32px] p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col gap-4">
            <div className="flex justify-between items-start">
                <div>
                    <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">Net Liquidity</span>
                    <h2 className="text-4xl font-black mt-1 tracking-tight">{formatCurrency(stats.totalBalance)}</h2>
                </div>
                <button onClick={() => setIsHidden(!isHidden)} className="p-2 bg-white/20 rounded-full hover:bg-white/30 transition z-50 relative">
                    {isHidden ? <EyeOff size={20} className="text-white" /> : <Eye size={20} className="text-white" />}
                </button>
            </div>
            
            {/* Dynamic Provider Balances */}
            <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/10">
                {Object.entries(stats.balances).slice(0, 3).map(([provider, balance]) => (
                    <div key={provider} className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${getProviderColor(provider)}`}>
                            {getProviderIcon(provider)}
                        </div>
                        <div className="overflow-hidden">
                            <p className="text-[10px] text-gray-400 font-bold uppercase truncate">{provider}</p>
                            <p className="text-sm font-bold truncate">{formatCurrency(balance)}</p>
                        </div>
                    </div>
                ))}
            </div>
        </div>
        <div className="absolute right-[-10%] bottom-[-10%] opacity-5 rotate-12">
            <ShieldCheck size={180} />
        </div>
      </div>

      <StatCard 
        title="In (Month)" 
        value={formatCurrency(stats.income)} 
        color="green" 
        icon={<TrendingUp size={20}/>}
        delay={100}
      />
      <StatCard 
        title="Out (Month)" 
        value={formatCurrency(stats.expense)} 
        color="red" 
        icon={<TrendingDown size={20}/>}
        delay={200}
      />
      
      {/* Monthly Target (Optional) */}
      <div className="col-span-2 bg-white dark:bg-gray-800 p-5 rounded-[28px] border border-gray-100 dark:border-gray-700 shadow-sm animate-fade-in" style={{animationDelay: '300ms'}}>
         <div className="flex justify-between items-center mb-2">
            <h4 className="font-bold text-gray-500 dark:text-gray-400 text-[10px] uppercase tracking-wider">Monthly Spend Target</h4>
            <span className="text-xs font-black text-gray-900 dark:text-white">
                {stats.expense > 0 ? Math.min(100, Math.round((stats.expense / 50000) * 100)) : 0}%
            </span>
         </div>
         <div className="h-2.5 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
            <div 
                className="h-full bg-blue-500 rounded-full transition-all duration-1000" 
                style={{ width: `${Math.min(100, (stats.expense / 50000) * 100)}%` }} 
            />
         </div>
      </div>
    </div>
  );
};