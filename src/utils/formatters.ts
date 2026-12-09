import { format, isSameDay, subDays } from 'date-fns';
import { isRealIncome } from './analytics';
import type { Provider, TransactionData, TransactionType } from './types';

export const formatMoney = (
  amount: number,
  currency = 'KES',
  hidden = false,
  decimals = 0,
): string => {
  if (hidden) return `${currency} ••••••`;
  const formatted = Math.abs(amount).toLocaleString('en-KE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${currency} ${formatted}`;
};

const compactFormatter = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Short money label for tight spaces, e.g. "KES 16.9K". */
export const formatCompactMoney = (amount: number, currency = 'KES', hidden = false): string => {
  if (hidden) return `${currency} ••••`;
  return `${currency} ${compactFormatter.format(Math.abs(amount))}`;
};

export const providerLabel = (provider: Provider, accountName?: string): string => {
  if (accountName) return accountName;
  switch (provider) {
    case 'MPESA':
      return 'M-Pesa';
    case 'AIRTEL_MONEY':
      return 'Airtel Money';
    case 'BANK':
      return 'Bank';
    case 'CASH':
      return 'Cash';
    case 'GOOGLE_PAY':
      return 'Google Pay';
    case 'PAYPAL':
      return 'PayPal';
    default:
      return 'Other';
  }
};

export const typeLabel = (type: TransactionType): string => {
  switch (type) {
    case 'SENT':
      return 'Sent';
    case 'RECEIVED':
      return 'Received';
    case 'PAYBILL':
      return 'Paybill';
    case 'BUY_GOODS':
      return 'Buy Goods';
    case 'POCHI':
      return 'Pochi';
    case 'WITHDRAW':
      return 'Withdraw';
    case 'DEPOSIT':
      return 'Deposit';
    case 'AIRTIME':
      return 'Airtime';
    case 'FULIZA':
      return 'Fuliza';
    case 'FULIZA_REPAY':
      return 'Fuliza Repay';
    case 'SAVINGS_TRANSFER':
      return 'Savings Transfer';
    case 'REVERSAL':
      return 'Reversal';
    case 'MANUAL_EXPENSE':
      return 'Cash Out';
    case 'MANUAL_INCOME':
      return 'Cash In';
    default:
      return 'Transaction';
  }
};

export const transactionTone = (tx: TransactionData): 'income' | 'expense' | 'transfer' => {
  if (tx.isInternalTransfer || tx.type === 'SAVINGS_TRANSFER' || tx.type === 'FULIZA' || tx.type === 'FULIZA_REPAY') {
    return 'transfer';
  }
  if (isRealIncome(tx) || tx.type === 'REVERSAL') return 'income';
  return 'expense';
};

const SPECIAL_TOKENS: Record<string, string> = {
  'M-PESA': 'M-Pesa',
  MPESA: 'M-Pesa',
  'M-SHWARI': 'M-Shwari',
  MSHWARI: 'M-Shwari',
  KPLC: 'KPLC',
  KCB: 'KCB',
  ATM: 'ATM',
  NCBA: 'NCBA',
  DTB: 'DTB',
  'I&M': 'I&M',
  NHIF: 'NHIF',
  SHA: 'SHA',
  HELB: 'HELB',
  KFC: 'KFC',
  SGR: 'SGR',
  TV: 'TV',
  SIM: 'SIM',
  SMS: 'SMS',
};

export const formatDisplayName = (raw?: string): string => {
  if (!raw) return 'Unknown';
  const stripped = raw
    .replace(/\b(?:\+?254|0)[17]\d{2}[*\d]{4,7}\b/g, '')
    .replace(/\b0\d{2}\*{2,4}\d{2,4}\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-·.,:\s]+|[-·.,:\s]+$/g, '')
    .trim();

  const base = stripped || raw.trim();
  if (!base) return 'Unknown';

  // Preserve intentional mixed case unless it is all uppercase or all lowercase
  const hasLower = /[a-z]/.test(base);
  const hasUpper = /[A-Z]/.test(base);
  if (hasLower && hasUpper) {
    return base;
  }

  return base
    .split(/\s+/)
    .map((word) => {
      const upper = word.toUpperCase();
      if (SPECIAL_TOKENS[upper]) return SPECIAL_TOKENS[upper];
      if (/^[0-9]+$/.test(word)) return word;
      if (word.includes('-')) {
        return word
          .split('-')
          .map((part) => {
            const pUp = part.toUpperCase();
            if (SPECIAL_TOKENS[pUp]) return SPECIAL_TOKENS[pUp];
            return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
          })
          .join('-');
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
};

export const formatRelativeDay = (date: Date, now: Date = new Date()): string => {
  if (isSameDay(date, now)) return 'Today';
  if (isSameDay(date, subDays(now, 1))) return 'Yesterday';
  if (date.getFullYear() === now.getFullYear()) return format(date, 'EEE, MMM d');
  return format(date, 'MMM d, yyyy');
};
