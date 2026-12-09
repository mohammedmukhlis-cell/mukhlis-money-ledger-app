import React from 'react';
import { ArrowDownToLine, CheckCircle2, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { UpdateInfo } from '../../utils/types';

interface UpdateModalProps {
  open: boolean;
  update: UpdateInfo | null;
  installing: boolean;
  progress: number | null;
  onInstall: () => Promise<void>;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  update,
  installing,
  progress,
  onInstall,
  onClose,
}) => {
  if (!open || !update) return null;

  const sizeMb = update.assetSize > 0 ? (update.assetSize / 1024 / 1024).toFixed(1) : null;
  const pct = progress !== null ? Math.min(100, Math.max(0, progress)) : null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="App Update Available"
    >
      <div className="glass-card w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe animate-sheet shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                New Update Ready
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                v{update.currentVersion} → v{update.latestVersion}
                {sizeMb ? ` · ${sizeMb} MB` : ''}
              </p>
            </div>
          </div>

          {!installing && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Later"
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="glass-subcard p-3.5 mb-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            What&apos;s New
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line max-h-36 overflow-y-auto">
            {update.releaseNotes?.trim() ||
              'Bug fixes, smoother performance, and usability improvements.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 mb-4">
          <ShieldCheck size={15} className="shrink-0" />
          <span>Your history, categories, and settings stay completely safe.</span>
        </div>

        {installing && (
          <div className="mb-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {pct !== null && pct >= 100
                  ? 'Opening Android installer...'
                  : 'Downloading update safely...'}
              </span>
              {pct !== null && (
                <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                  {pct}%
                </span>
              )}
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-150"
                style={{ width: `${pct !== null ? Math.max(8, pct) : 45}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2.5">
          {!installing && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Later
            </button>
          )}
          <button
            type="button"
            disabled={installing}
            onClick={() => void onInstall()}
            className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-65"
          >
            {installing ? (
              <>
                <CheckCircle2 size={16} /> Updating...
              </>
            ) : (
              <>
                <ArrowDownToLine size={16} /> Update Now
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
