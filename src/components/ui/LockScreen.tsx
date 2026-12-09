import React from 'react';
import { Fingerprint, ShieldCheck } from 'lucide-react';

interface LockScreenProps {
  onUnlock: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ onUnlock }) => {
  return (
    <div className="fixed inset-0 z-[80] bg-[#F7F7F5] dark:bg-[#09090B] flex flex-col items-center justify-center p-6">
      <div className="fintech-card w-full max-w-xs p-7 text-center">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center mx-auto mb-5">
          <ShieldCheck size={24} />
        </div>
        <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight mb-1">
          The Watcher is locked
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6">
          Authenticate with biometrics or your device PIN to view balances and SMS history.
        </p>
        <button
          type="button"
          onClick={onUnlock}
          className="w-full py-3 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <Fingerprint size={18} />
          Unlock Ledger
        </button>
      </div>
    </div>
  );
};
