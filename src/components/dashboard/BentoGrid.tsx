import React, { useMemo, useState } from 'react';
import { StatCard } from './StatCard';
import { TrendingUp, TrendingDown, Smartphone, ShieldCheck, Wallet, Eye, EyeOff } from 'lucide-react';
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
    
    // Total Balances (latest from each provider)
    const mpesaTxns = transactions.filter(t => t.provider === 'MPESA').sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
    const airtelTxns = transactions.filter(t => t.provider === 'AIRTEL_MONEY').sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
    
    const latestMpesaBalance = mpesaTxns.find(t => t.balance !== undefined)?.balance || 0;
    const latestAirtelBalance = airtelTxns.find(t => t.balance !== undefined)?.balance || 0;
    
    // Monthly aggregation & Cash Wallet
    let income = 0;
    let expense = 0;
    let cashBalance = 0;

    transactions.forEach(t => {
        // Cash Wallet Logic (All Time)
        if (t.type === 'WITHDRAW') {
            cashBalance += t.amount; // Withdrawals add to physical cash
        } else if (t.provider === 'CASH') {
            if (t.type === 'MANUAL_INCOME') cashBalance += t.amount;
            else if (t.type === 'MANUAL_EXPENSE') cashBalance -= t.amount;
        }

        // Monthly Flow Logic
        if (t.timestamp.getMonth() === currentMonth && t.timestamp.getFullYear() === currentYear) {
            if (t.type === 'RECEIVED' || t.type === 'MANUAL_INCOME') income += t.amount;
            else if (['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type)) expense += t.amount;
        }
    });

    return {
        income,
        expense,
        mpesaBalance: latestMpesaBalance,
        airtelBalance: latestAirtelBalance,
        cashBalance,
        totalBalance: latestMpesaBalance + latestAirtelBalance + cashBalance
    };
  }, [transactions]);

  const formatCurrency = (amount: number) => {
      if (isHidden) return '••••••';
      return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(amount);
  };

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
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
            
            <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/10">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-emerald-500/20 rounded-lg">
                        <Smartphone size={14} className="text-emerald-400" />
                    </div>
                    <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">Safaricom</p>
                        <p className="text-sm font-bold">{formatCurrency(stats.mpesaBalance)}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-rose-500/20 rounded-lg">
                        <Smartphone size={14} className="text-rose-400" />
                    </div>
                    <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">Airtel</p>
                        <p className="text-sm font-bold">{formatCurrency(stats.airtelBalance)}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-500/20 rounded-lg">
                        <Wallet size={14} className="text-blue-400" />
                    </div>
                    <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-tighter">Cash</p>
                        <p className="text-sm font-bold">{formatCurrency(stats.cashBalance)}</p>
                    </div>
                </div>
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
         <p className="text-[10px] text-gray-400 mt-2 font-medium italic">Spending velocity is normal.</p>
      </div>
    </div>
  );
};
