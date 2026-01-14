import React, { useMemo } from 'react';
import { StatCard } from './StatCard';
import { TrendingUp, TrendingDown, Smartphone, ShieldCheck, Wallet } from 'lucide-react';
import type { TransactionData } from '../../utils/types';
import { usePrivacy } from '../../utils/PrivacyContext';

interface BentoGridProps {
  transactions: TransactionData[];
}

export const BentoGrid: React.FC<BentoGridProps> = ({ transactions }) => {
  const { isPrivacyMode } = usePrivacy();

  const stats = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    
    // Total Balances (latest from each provider)
    const mpesaTxns = transactions.filter(t => t.provider === 'MPESA').sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
    const airtelTxns = transactions.filter(t => t.provider === 'AIRTEL_MONEY').sort((a,b) => b.timestamp.getTime() - a.timestamp.getTime());
    
    const latestMpesaBalance = mpesaTxns.find(t => t.balance !== undefined)?.balance || 0;
    const latestAirtelBalance = airtelTxns.find(t => t.balance !== undefined)?.balance || 0;
    
    // Monthly aggregation
    let income = 0;
    let expense = 0;
    let cashBalance = 0; // Initialize cashBalance

    transactions.forEach(t => {
        if (t.timestamp.getMonth() === currentMonth) {
            if (t.type === 'RECEIVED' || t.type === 'MANUAL_INCOME') income += t.amount;
            else if (['SENT', 'PAYBILL', 'BUY_GOODS', 'WITHDRAW', 'AIRTIME', 'MANUAL_EXPENSE'].includes(t.type)) expense += t.amount;
        }
        // Calculate cash balance from manual entries
        if (t.provider === 'CASH') { // Explicitly check for CASH provider
            if (t.type === 'MANUAL_INCOME') cashBalance += t.amount;
            else if (t.type === 'MANUAL_EXPENSE') cashBalance -= t.amount;
        }
    });

    return {
        income,
        expense,
        mpesaBalance: latestMpesaBalance,
        airtelBalance: latestAirtelBalance,
        cashBalance, // Include cashBalance in the returned stats
        totalBalance: latestMpesaBalance + latestAirtelBalance + cashBalance // Include cashBalance in total
    };
  }, [transactions]);

  const formatCurrency = (amount: number) => {
      if (isPrivacyMode) return 'KES ****';
      return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(amount);
  };

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {/* 1. Main Balance Box (Safaricom + Airtel + Cash + Total) */}
      <div className="col-span-2 bg-gradient-to-br from-gray-900 to-gray-800 rounded-[32px] p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col gap-4">
            <div>
                <span className="text-gray-400 text-xs font-bold uppercase tracking-wider">Net Liquidity</span>
                <h2 className="text-4xl font-black mt-1 tracking-tight">{formatCurrency(stats.totalBalance)}</h2>
            </div>
            
            <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/10"> {/* Changed to grid-cols-3 */}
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
                        <p className="text-[10px] text-gray-400 font-bold uppercase">Airtel Money</p>
                        <p className="text-sm font-bold">{formatCurrency(stats.airtelBalance)}</p>
                    </div>
                </div>
                {/* New Cash Balance Display */}
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-500/20 rounded-lg">
                        <Wallet size={14} className="text-blue-400" />
                    </div>
                    <div>
                        <p className="text-[10px] text-gray-400 font-bold uppercase">Cash (Manual)</p>
                        <p className="text-sm font-bold">{formatCurrency(stats.cashBalance)}</p>
                    </div>
                </div>
            </div>
        </div>
        
        {/* Abstract Background Icon */}
        <div className="absolute right-[-10%] bottom-[-10%] opacity-5 rotate-12">
            <ShieldCheck size={180} />
        </div>
      </div>

      {/* 2. Monthly Stats Boxes (Below the balance box) */}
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
      
      {/* 3. Monthly Budget Progress */}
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