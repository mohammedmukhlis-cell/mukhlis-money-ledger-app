import {
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  Briefcase,
  Car,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  PiggyBank,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  Users,
  Utensils,
  Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Provider } from './types';

export interface CategoryMeta {
  icon: LucideIcon;
  badgeClass: string;
  barClass: string;
  dotClass: string;
}

const DEFAULT_META: CategoryMeta = {
  icon: Tag,
  badgeClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
  barClass: 'bg-slate-500 dark:bg-slate-400',
  dotClass: 'bg-slate-400',
};

const CATEGORY_MAP: Record<string, CategoryMeta> = {
  'Food & Dining': {
    icon: Utensils,
    badgeClass: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
    barClass: 'bg-orange-500',
    dotClass: 'bg-orange-500',
  },
  Groceries: {
    icon: ShoppingCart,
    badgeClass: 'bg-lime-500/14 text-lime-700 dark:text-lime-400',
    barClass: 'bg-lime-500',
    dotClass: 'bg-lime-500',
  },
  Transport: {
    icon: Car,
    badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
    barClass: 'bg-sky-500',
    dotClass: 'bg-sky-500',
  },
  Utilities: {
    icon: Zap,
    badgeClass: 'bg-amber-500/14 text-amber-600 dark:text-amber-400',
    barClass: 'bg-amber-500',
    dotClass: 'bg-amber-500',
  },
  'Airtime & Data': {
    icon: Smartphone,
    badgeClass: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
    barClass: 'bg-cyan-500',
    dotClass: 'bg-cyan-500',
  },
  'Rent & Housing': {
    icon: Home,
    badgeClass: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-400',
    barClass: 'bg-indigo-500',
    dotClass: 'bg-indigo-500',
  },
  Health: {
    icon: HeartPulse,
    badgeClass: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
    barClass: 'bg-rose-500',
    dotClass: 'bg-rose-500',
  },
  Shopping: {
    icon: ShoppingBag,
    badgeClass: 'bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400',
    barClass: 'bg-fuchsia-500',
    dotClass: 'bg-fuchsia-500',
  },
  Entertainment: {
    icon: Film,
    badgeClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
    barClass: 'bg-violet-500',
    dotClass: 'bg-violet-500',
  },
  Education: {
    icon: GraduationCap,
    badgeClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
    barClass: 'bg-blue-500',
    dotClass: 'bg-blue-500',
  },
  'Family & Friends': {
    icon: Users,
    badgeClass: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
    barClass: 'bg-teal-500',
    dotClass: 'bg-teal-500',
  },
  Business: {
    icon: Briefcase,
    badgeClass: 'bg-slate-600/12 text-slate-700 dark:text-slate-300',
    barClass: 'bg-slate-600 dark:bg-slate-400',
    dotClass: 'bg-slate-500',
  },
  'Fees & Charges': {
    icon: Receipt,
    badgeClass: 'bg-zinc-500/12 text-zinc-600 dark:text-zinc-300',
    barClass: 'bg-zinc-500',
    dotClass: 'bg-zinc-400',
  },
  'Savings & Investments': {
    icon: PiggyBank,
    badgeClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
    dotClass: 'bg-emerald-500',
  },
  Income: {
    icon: ArrowDownLeft,
    badgeClass: 'bg-emerald-500/14 text-emerald-600 dark:text-emerald-400',
    barClass: 'bg-emerald-500',
    dotClass: 'bg-emerald-500',
  },
  Transfer: {
    icon: ArrowLeftRight,
    badgeClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-300',
    barClass: 'bg-slate-500',
    dotClass: 'bg-slate-400',
  },
  'Cash Withdrawal': {
    icon: Banknote,
    badgeClass: 'bg-amber-500/14 text-amber-600 dark:text-amber-400',
    barClass: 'bg-amber-500',
    dotClass: 'bg-amber-500',
  },
  Uncategorized: DEFAULT_META,
};

export const getCategoryMeta = (category?: string): CategoryMeta => {
  if (!category) return DEFAULT_META;
  return CATEGORY_MAP[category] ?? DEFAULT_META;
};

export const getProviderStyle = (provider: Provider): { dot: string; tint: string } => {
  switch (provider) {
    case 'MPESA':
      return {
        dot: 'bg-emerald-500',
        tint: 'border-emerald-500/20',
      };
    case 'AIRTEL_MONEY':
      return {
        dot: 'bg-rose-500',
        tint: 'border-rose-500/20',
      };
    case 'BANK':
      return {
        dot: 'bg-sky-500',
        tint: 'border-sky-500/20',
      };
    case 'GOOGLE_PAY':
      return {
        dot: 'bg-indigo-500',
        tint: 'border-indigo-500/20',
      };
    case 'PAYPAL':
      return {
        dot: 'bg-blue-600',
        tint: 'border-blue-500/20',
      };
    default:
      return {
        dot: 'bg-amber-500',
        tint: 'border-amber-500/20',
      };
  }
};
