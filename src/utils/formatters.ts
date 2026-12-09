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
