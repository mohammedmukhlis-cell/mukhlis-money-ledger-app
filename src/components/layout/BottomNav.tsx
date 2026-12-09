import React from 'react';
import { Home, List, PieChart, Plus, Settings } from 'lucide-react';

export type NavTab = 'home' | 'analytics' | 'history' | 'settings';

interface BottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenManualEntry: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenManualEntry,
}) => {
  const navBtn = (tab: NavTab, label: string, Icon: typeof Home) => {
    const active = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => onChangeTab(tab)}
        className={`flex-1 flex flex-col items-center justify-center py-2 transition-colors ${
          active
            ? 'text-zinc-900 dark:text-zinc-100'
            : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
        }`}
      >
        <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
        <span className={`text-[11px] mt-1 ${active ? 'font-semibold' : 'font-medium'}`}>
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md border-t border-[#E4E4E0] dark:border-[#232329] pb-safe">
      <div className="max-w-lg mx-auto flex items-center justify-between px-2">
        {navBtn('home', 'Home', Home)}
        {navBtn('analytics', 'Insights', PieChart)}

        <div className="px-2 py-1.5">
          <button
            type="button"
            onClick={onOpenManualEntry}
            aria-label="Add manual transaction"
            className="w-11 h-11 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus size={20} strokeWidth={2.3} />
          </button>
        </div>

        {navBtn('history', 'Ledger', List)}
        {navBtn('settings', 'Settings', Settings)}
      </div>
    </nav>
  );
};
