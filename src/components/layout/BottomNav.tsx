import React from 'react';
import { Plus } from 'lucide-react';

export type NavTab = 'home' | 'analytics' | 'history' | 'settings';

interface BottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onOpenManualEntry: () => void;
}

const TAB_LABELS: Record<NavTab, string> = {
  home: 'Home',
  analytics: 'Spending',
  history: 'History',
  settings: 'Settings',
};

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenManualEntry,
}) => {
  const dashBtn = (tab: NavTab) => {
    const active = activeTab === tab;
    const label = TAB_LABELS[tab];
    return (
      <button
        key={tab}
        type="button"
        onClick={() => onChangeTab(tab)}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className="flex flex-col items-center justify-center px-3 py-2.5 min-w-[44px] active:scale-90 transition-transform"
      >
        <span
          className={`block h-[3px] rounded-full transition-all duration-200 ${
            active
              ? 'w-7 bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.65)]'
              : 'w-3.5 bg-slate-400/40 dark:bg-white/25 hover:bg-slate-500/60 dark:hover:bg-white/40'
          }`}
        />
        <span
          className={`text-[9px] mt-1 tracking-wide transition-opacity duration-150 ${
            active
              ? 'text-blue-600 dark:text-blue-400 font-semibold opacity-100'
              : 'text-slate-400 dark:text-slate-500 opacity-0'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Page navigation"
      className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-gradient-to-t from-[#F4F6FA]/95 via-[#F4F6FA]/75 to-transparent dark:from-[#0B0D12]/95 dark:via-[#0B0D12]/75 pointer-events-none"
    >
      <div className="max-w-sm mx-auto px-6 py-1 flex items-center justify-between pointer-events-auto">
        {dashBtn('home')}
        {dashBtn('analytics')}

        <button
          type="button"
          onClick={onOpenManualEntry}
          aria-label="Add cash or manual entry"
          className="w-11 h-8 rounded-xl glass-subcard border-blue-500/35 text-blue-600 dark:text-blue-400 flex items-center justify-center active:scale-90 transition-transform"
        >
          <Plus size={17} strokeWidth={2.2} />
        </button>

        {dashBtn('history')}
        {dashBtn('settings')}
      </div>
    </nav>
  );
};
