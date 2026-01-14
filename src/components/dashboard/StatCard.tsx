import React from 'react';
import { ArrowUpRight, ArrowDownRight, Activity } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  trend?: string;
  trendDirection?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  color?: 'blue' | 'green' | 'red' | 'purple' | 'orange' | 'gray'; // Added 'gray'
  className?: string;
  delay?: number;
}

export const StatCard: React.FC<StatCardProps> = ({ 
  title, 
  value, 
  trend, 
  trendDirection = 'neutral',
  icon,
  color = 'blue',
  className = '',
  delay = 0
}) => {
  const colors = {
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400',
    red: 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400',
    purple: 'bg-violet-50 text-violet-600 dark:bg-violet-900/20 dark:text-violet-400',
    orange: 'bg-orange-50 text-orange-600 dark:bg-orange-900/20 dark:text-orange-400',
    gray: 'bg-gray-100 text-gray-700 dark:bg-gray-700/50 dark:text-gray-300', // Added gray color scheme
  };

  return (
    <div 
      className={`bg-white dark:bg-gray-800 rounded-3xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between h-full animate-fade-in ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex justify-between items-start mb-4">
        <div className={`p-2.5 rounded-2xl ${colors[color]}`}>
          {icon || <Activity size={20} />}
        </div>
        {trend && (
          <div className={`flex items-center text-xs font-semibold px-2 py-1 rounded-full ${
            trendDirection === 'up' ? 'bg-green-100 text-green-700' : 
            trendDirection === 'down' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
          }`}>
            {trendDirection === 'up' ? <ArrowUpRight size={12} className="mr-1"/> : 
             trendDirection === 'down' ? <ArrowDownRight size={12} className="mr-1"/> : null}
            {trend}
          </div>
        )}
      </div>
      <div>
        <h4 className="text-gray-500 dark:text-gray-400 text-sm font-medium mb-1">{title}</h4>
        <span className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">{value}</span>
      </div>
    </div>
  );
};
