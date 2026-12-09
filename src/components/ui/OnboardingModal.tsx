import React from 'react';
import { Lock, ShieldCheck, Smartphone } from 'lucide-react';

interface OnboardingModalProps {
  onGrantPermissions: () => void;
  onContinueOfflineManual: () => void;
  onOpenGuide?: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  onGrantPermissions,
  onContinueOfflineManual,
  onOpenGuide,
}) => {
  return (
    <div className="min-h-screen bg-[#F4F6FA] dark:bg-[#0B0D12] flex flex-col items-center justify-center p-5">
      <div className="glass-hero w-full max-w-md p-6 sm:p-7 animate-sheet">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/20">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-950 dark:text-white tracking-tight">
              The Watcher
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Simple M-Pesa, Airtel Money & bank tracking on your phone
            </p>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          <div className="glass-subcard p-3.5 flex gap-3">
            <Lock size={17} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Everything Stays on Your Phone
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                No sign-ups, no cloud accounts, and zero ads. Your money data never leaves your device.
              </p>
            </div>
          </div>

          <div className="glass-subcard p-3.5 flex gap-3">
            <Smartphone size={17} className="text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Only Money Messages Are Read
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                Automatically organizes M-Pesa, Airtel Money, and bank alerts — personal chats and login codes are ignored.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={onGrantPermissions}
            className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold active:scale-[0.98] transition-all shadow-lg shadow-emerald-600/20"
          >
            Allow Money SMS Access
          </button>
          <button
            type="button"
            onClick={onContinueOfflineManual}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            Set up manually instead (or restore backup)
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline transition-colors"
            >
              See how it works (Quick Tour)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
