import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { HelpCircle, Lock, RefreshCw, Sparkles, X } from 'lucide-react';
import { useLedger } from '../../context/useLedger';
import { BentoGrid } from '../dashboard/BentoGrid';

interface HomeViewProps {
  onOpenSpending: () => void;
  onOpenHistory: () => void;
  onOpenGuide: () => void;
  onOpenUpdateModal: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenSpending,
  onOpenHistory,
  onOpenGuide,
  onOpenUpdateModal,
}) => {
  const {
    transactions,
    syncing,
    preferences,
    availableUpdate,
    dismissUpdate,
    syncNow,
    updatePreferences,
    lockApp,
  } = useLedger();

  const monthLabel = useMemo(() => format(new Date(), 'MMMM yyyy'), []);

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-24 min-h-screen flex flex-col justify-between animate-view">
      <div>
        <header className="flex items-center justify-between py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              The Watcher
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{monthLabel}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGuide}
              aria-label="How to use The Watcher"
              className="p-2 rounded-2xl glass-card text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
            >
              <HelpCircle size={17} />
            </button>
            {preferences.biometricLock && (
              <button
                type="button"
                onClick={lockApp}
                aria-label="Lock app"
                className="p-2 rounded-2xl glass-card text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
              >
                <Lock size={17} />
              </button>
            )}
            <button
              type="button"
              onClick={() => void syncNow(false)}
              disabled={syncing}
              aria-label="Sync messages"
              className="px-3.5 py-2 rounded-2xl glass-card text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 active:scale-95 transition-transform disabled:opacity-60"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin text-blue-500' : ''} />
              {syncing ? 'Syncing...' : 'Sync'}
            </button>
          </div>
        </header>

        {availableUpdate?.updateAvailable && (
          <div className="glass-card p-3 mb-3 flex items-center justify-between gap-2 border-blue-500/35">
            <button
              type="button"
              onClick={onOpenUpdateModal}
              className="flex items-center gap-2.5 min-w-0 text-left flex-1"
            >
              <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Sparkles size={15} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Update v{availableUpdate.latestVersion} is ready
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Tap here to see what&apos;s new and install
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={dismissUpdate}
              aria-label="Dismiss update"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={15} />
            </button>
          </div>
        )}

        <BentoGrid
          transactions={transactions}
          isHidden={preferences.privacyMode}
          onTogglePrivacy={() => void updatePreferences({ privacyMode: !preferences.privacyMode })}
          onOpenSpending={onOpenSpending}
          onOpenHistory={onOpenHistory}
        />
      </div>
    </div>
  );
};
