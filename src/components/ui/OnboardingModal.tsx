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
    <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#09090B] flex flex-col items-center justify-center p-5">
      <div className="fintech-card w-full max-w-md p-6 sm:p-7">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 flex items-center justify-center">
            <ShieldCheck size={20} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 tracking-tight">
              The Watcher
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Private offline ledger for M-Pesa, Airtel Money & Banks
            </p>
          </div>
        </div>

        <div className="space-y-3 mb-6">
          <div className="fintech-subcard p-3.5 flex gap-3">
            <Lock size={17} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                100% On-Device Processing
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                Zero analytics, zero telemetry, zero servers. All parsing and IndexedDB storage happen locally on your device.
              </p>
            </div>
          </div>

          <div className="fintech-subcard p-3.5 flex gap-3">
            <Smartphone size={17} className="text-zinc-700 dark:text-zinc-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Filtered Financial SMS Access
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                Reads only transaction messages from financial senders (M-Pesa, Airtel Money, Kenyan banks) — personal chats and OTPs are ignored natively.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onGrantPermissions}
            className="w-full py-3 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold active:scale-[0.98] transition-transform"
          >
            Allow Financial SMS Sync
          </button>
          <button
            type="button"
            onClick={onContinueOfflineManual}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
          >
            Continue without SMS permission (manual / restore mode)
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="w-full py-2 px-4 rounded-xl text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline transition-colors"
            >
              See how it works (Quick Guide)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
