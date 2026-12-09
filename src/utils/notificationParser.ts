import { SmsParser } from './smsParser';
import { categorizeTransaction } from './categorizer';
import type { CategoryRule, Provider, TransactionData, TransactionType } from './types';

export interface NotificationEventPayload {
  package?: string;
  title?: string;
  text?: string;
  apptitle?: string;
  time?: number;
}

const EXPENSE_DIRECTIONS = new Set<TransactionType>([
  'SENT',
  'PAYBILL',
  'BUY_GOODS',
  'POCHI',
  'WITHDRAW',
  'AIRTIME',
  'MANUAL_EXPENSE',
]);

const sameDirectionGroup = (a: TransactionType, b: TransactionType): boolean =>
  (EXPENSE_DIRECTIONS.has(a) && EXPENSE_DIRECTIONS.has(b)) || a === b;

export const isDuplicateTransaction = (
  candidate: TransactionData,
  existing: TransactionData[],
): boolean => {
  const candidateTime = candidate.timestamp.getTime();
  return existing.some((tx) => {
    if (tx.transactionId === candidate.transactionId) return true;
    if (!sameDirectionGroup(tx.type, candidate.type)) return false;
    if (Math.abs(tx.amount - candidate.amount) >= 0.01) return false;
    return Math.abs(tx.timestamp.getTime() - candidateTime) <= 120_000;
  });
};

export const parseNotificationTransaction = (
  event: NotificationEventPayload,
  customRules: CategoryRule[] = [],
): TransactionData | null => {
  const pkg = (event.package || '').toLowerCase();
  if (!pkg || pkg === 'com.pocketledger.app' || pkg === 'android' || pkg === 'com.android.systemui') {
    return null;
  }

  const title = (event.title || event.apptitle || '').trim();
  const body = (event.text || '').trim();
  if (!body) return null;

  const timestamp = new Date(event.time || Date.now());
  const combined = `${title} ${body}`.trim();

  // Delegate standard SMS/Mobile Money alerts cleanly to SmsParser
  const smsAttempt = SmsParser.parse(body, title || pkg, timestamp, customRules);
  if (smsAttempt.success && smsAttempt.data) {
    return { ...smsAttempt.data, source: 'NOTIFICATION' };
  }

  let provider: Provider | null = null;
  if (pkg.includes('walletnfcrel') || pkg.includes('nbu.paisa') || pkg.includes('google') && /paid|pay/i.test(combined)) {
    provider = 'GOOGLE_PAY';
  } else if (pkg.includes('paypal')) {
    provider = 'PAYPAL';
  } else if (/(equity|kcb|coop|ncba|absa|stanbic|imbank|loop)/i.test(pkg)) {
    provider = 'BANK';
  }

  if (!provider) return null;

  const amountMatch = combined.match(/(USD|\$|EUR|€|GBP|£|KES|Ksh)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
  if (!amountMatch) return null;

  const rawCurrency = amountMatch[1].toUpperCase();
  const currencyMap: Record<string, string> = {
    $: 'USD',
    '€': 'EUR',
    '£': 'GBP',
    KSH: 'KES',
  };
  const currency = currencyMap[rawCurrency] || rawCurrency;
  const amount = parseFloat(amountMatch[2].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isIncome = /\b(received|credited|refunded|got\s+paid)\b/i.test(combined);
  const type: TransactionType = isIncome ? 'RECEIVED' : 'BUY_GOODS';

  const merchantMatch = combined.match(/(?:to|at|from)\s+([A-Za-z0-9\s.&'-]{2,40})(?:\.|$|\s+with)/i);
  const otherParty = (merchantMatch?.[1] || title || provider).trim();
  const category = isIncome
    ? 'Income'
    : categorizeTransaction(otherParty, combined, customRules) || 'Shopping';

  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    hash = (hash * 31 + combined.charCodeAt(i)) | 0;
  }

  return {
    transactionId: `NOTIF_${provider}_${timestamp.getTime()}_${Math.abs(hash)}`,
    provider,
    type,
    amount,
    currency,
    otherParty,
    timestamp,
    rawMessage: combined,
    transactionCost: 0,
    category: category === 'Uncategorized' ? (isIncome ? 'Income' : 'Shopping') : category,
    source: 'NOTIFICATION',
  };
};
