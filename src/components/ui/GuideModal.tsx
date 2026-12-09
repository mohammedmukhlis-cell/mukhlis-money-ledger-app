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
    title: 'Reads Only Money Messages',
    subtitle: 'Your personal texts and one-time codes stay private.',
    body: 'The Watcher reads only payment alerts from M-Pesa, Airtel Money, and banks right on your phone. Nothing is ever uploaded anywhere. Tap Sync anytime to pull in your newest transactions.',
    tip: 'Want card & app alerts too? Turn on Read Payment App Alerts in Settings.',
    Icon: Smartphone,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/25',
  },
  {
    title: 'Balance Orb & Bubbles',
    subtitle: 'See everything at one calm glance on Page 1.',
    body: 'The glowing blue orb shows your Total Balance across M-Pesa, Airtel Money, and Bank. Wallet bubbles scale by size. Cash Withdrawn counts cash taken out this month as spent so it never inflates your balance.',
    tip: 'Tap the orb or eye icon anytime to hide numbers in public. Swipe left or tap the bottom dashes to switch pages.',
    Icon: Wallet,
    accent: 'text-blue-600 dark:text-blue-400 bg-blue-500/12 border-blue-500/25',
  },
  {
    title: 'Where Your Money Went',
    subtitle: 'Swipe left to Spending for charts, fees & monthly limits.',
    body: 'Check Money In vs Money Out for This Month, Last Month, 30 Days, or 1 Year, plus fees you paid, regular bills, and monthly Budgets. Tap any category bar to jump straight to those transactions.',
    tip: 'You can also tap Money In or Money Out on Page 1 to jump directly to Spending.',
    Icon: PieChart,
    accent: 'text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/25',
  },
  {
    title: 'Easy History & Smart Memory',
    subtitle: 'Fix a category once and the app remembers forever.',
    body: 'Open History to search by person, shop, category, or note. Tap any transaction to rename it or change its category — tick "Always put this shop under..." and the app learns it for next time.',
    tip: 'Use the + dash button at the bottom anytime to add cash you spent or received by hand.',
    Icon: ListFilter,
    accent: 'text-violet-600 dark:text-violet-400 bg-violet-500/12 border-violet-500/25',
  },
  {
    title: 'Locked Tight & Self-Updating',
    subtitle: 'Private backups and effortless updates.',
    body: 'Turn on Fingerprint Lock or Block Screenshots in Settings, save a password-protected backup before changing phones, and update with 1 tap whenever a new version banner appears on Home.',
    tip: 'You can open this guide anytime using the ? button at the top of Home.',
    Icon: ShieldCheck,
    accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/25',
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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to use The Watcher"
    >
      <div className="glass-card w-full max-w-md p-5 sm:p-6 shadow-2xl animate-sheet" {...swipe}>
        <div className="flex items-center justify-between mb-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Guide · {step + 1} of {SLIDES.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            Skip <X size={13} />
          </button>
        </div>

        <div className="mb-5">
          <div
            className={`w-12 h-12 rounded-2xl border flex items-center justify-center mb-4 ${slide.accent}`}
          >
            <SlideIcon size={22} />
          </div>
          <h2 className="text-lg font-bold tracking-tight text-slate-950 dark:text-white">
            {slide.title}
          </h2>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            {slide.subtitle}
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed mt-3">
            {slide.body}
          </p>
          <div className="glass-subcard p-3 mt-3.5">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <span className="font-semibold text-slate-900 dark:text-white">Tip: </span>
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
                  ? 'w-6 bg-emerald-500'
                  : 'w-1.5 bg-slate-300 dark:bg-white/20'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="px-3.5 py-2.5 rounded-2xl glass-subcard text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1 disabled:opacity-35"
          >
            <ChevronLeft size={14} /> Back
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) onClose();
              else setStep((s) => Math.min(SLIDES.length - 1, s + 1));
            }}
            className="flex-1 py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1 active:scale-[0.98] transition-all"
          >
            {isLast ? (
              'Got It!'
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
