import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ListFilter,
  PieChart,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import { useSwipe } from '../../utils/useSwipe';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
}

const SLIDES = [
  {
    title: 'Private Local Sync',
    subtitle: 'Your financial inbox, processed strictly on your phone.',
    body: 'The Watcher reads only transaction SMS from M-Pesa, Airtel Money, and Kenyan banks directly on your device. Personal chats and OTP codes are ignored natively. Tap Sync anytime to pull new messages.',
    tip: 'Want card & wallet notifications too? Turn on Notification Listener in Settings.',
    Icon: Smartphone,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    title: 'Net Liquidity & Cash Withdrawn',
    subtitle: 'Track real balances without imaginary cash math.',
    body: 'Net Liquidity adds up only your verified digital balances (M-Pesa, Airtel Money, and Bank). Agent cash withdrawals are counted as spent and tracked under Cash Withdrawn so they never inflate your total.',
    tip: 'Tap the eye icon on the balance card whenever you want to mask numbers in public.',
    Icon: Wallet,
    accent: 'text-zinc-900 dark:text-zinc-100 bg-zinc-900/5 dark:bg-zinc-100/10 border-[#E4E4E0] dark:border-[#232329]',
  },
  {
    title: 'Insights, Budgets & Hidden Fees',
    subtitle: 'Spot leaks before they drain the month.',
    body: 'Switch between 7D, 30D, and 12M views to inspect spending vs income, category shares, all transaction & access fees paid, and recurring merchant bills detected automatically.',
    tip: 'Tap Budgets on the Home screen to set monthly caps per category with progress bars.',
    Icon: PieChart,
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    title: 'Ledger, Search & Auto-Rules',
    subtitle: 'Correct any entry once and automate the rest.',
    body: 'Search across thousands of records by merchant, confirmation code, category, or note. Tap any row to re-categorize it, add a note, or mark transfers between your own accounts so they do not inflate spending.',
    tip: 'Use the + button to log cash or custom entries, and add keyword Category Rules in Settings.',
    Icon: ListFilter,
    accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
  },
  {
    title: 'Security, Backups & Updates',
    subtitle: 'Zero servers. Full control.',
    body: 'Lock the app with Fingerprint/PIN and block app-switcher screenshots in Settings. Export encrypted AES-256 backups anytime. Whenever a new release is pushed, you will see an update prompt right on Home.',
    tip: 'You can replay this guide anytime from the ? button on Home or in Settings.',
    Icon: ShieldCheck,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
] as const;

const GuideModalBody: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [step, setStep] = useState(0);

  const swipe = useSwipe({
    onSwipeLeft: () => setStep((s) => Math.min(SLIDES.length - 1, s + 1)),
    onSwipeRight: () => setStep((s) => Math.max(0, s - 1)),
  });

  const slide = SLIDES[step];
  const SlideIcon = slide.Icon;
  const isLast = step === SLIDES.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to use The Watcher"
    >
      <div
        className="fintech-card w-full max-w-md p-5 sm:p-6 shadow-2xl"
        {...swipe}
      >
        <div className="flex items-center justify-between mb-4">
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
            Guide · Step {step + 1} of {SLIDES.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
          >
            Skip <X size={13} />
          </button>
        </div>

        <div className="mb-5">
          <div
            className={`w-11 h-11 rounded-2xl border flex items-center justify-center mb-4 ${slide.accent}`}
          >
            <SlideIcon size={20} />
          </div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            {slide.title}
          </h2>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mt-1">
            {slide.subtitle}
          </p>
          <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed mt-3">
            {slide.body}
          </p>
          <div className="fintech-subcard p-3 mt-3.5">
            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">Tip: </span>
              {slide.tip}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 mb-5">
          {SLIDES.map((item, idx) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === step
                  ? 'w-6 bg-zinc-900 dark:bg-zinc-100'
                  : 'w-1.5 bg-zinc-300 dark:bg-zinc-700'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-3.5 py-2.5 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1 disabled:opacity-35"
          >
            <ChevronLeft size={14} /> Back
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) onClose();
              else setStep((s) => Math.min(SLIDES.length - 1, s + 1));
            }}
            className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1 active:scale-[0.98] transition-transform"
          >
            {isLast ? (
              'Done'
            ) : (
              <>
                Next <ChevronRight size={14} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const GuideModal: React.FC<GuideModalProps> = ({ open, onClose }) =>
  open ? <GuideModalBody onClose={onClose} /> : null;
