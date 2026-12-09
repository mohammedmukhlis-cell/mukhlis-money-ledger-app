export type TransactionType =
  | 'SENT'
  | 'RECEIVED'
  | 'PAYBILL'
  | 'BUY_GOODS'
  | 'POCHI'
  | 'WITHDRAW'
  | 'DEPOSIT'
  | 'AIRTIME'
  | 'FULIZA'
  | 'FULIZA_REPAY'
  | 'SAVINGS_TRANSFER'
  | 'REVERSAL'
  | 'UNKNOWN'
  | 'MANUAL_EXPENSE'
  | 'MANUAL_INCOME';

export type Provider =
  | 'MPESA'
  | 'AIRTEL_MONEY'
  | 'BANK'
  | 'CASH'
  | 'GOOGLE_PAY'
  | 'PAYPAL'
  | 'UNKNOWN';

export type TransactionSource = 'SMS' | 'NOTIFICATION' | 'MANUAL' | 'IMPORT';

export interface TransactionData {
  transactionId: string;
  deviceId?: string;
  provider: Provider;
  type: TransactionType;
  amount: number;
  currency?: string;
  balance?: number;
  otherParty: string;
  timestamp: Date;
  rawMessage: string;
  transactionCost?: number;
  category?: string;
  senderPhoneNumber?: string;
  recipientPhoneNumber?: string;
  userLabel?: string;
  notes?: string;
  accountName?: string;
  simSlot?: number;
  smsReceivedAt?: number;
  isInternalTransfer?: boolean;
  source?: TransactionSource;
}

export interface ParseResult {
  success: boolean;
  data?: TransactionData;
  error?: string;
}

export interface CategoryRule {
  id: string;
  keyword: string;
  category: string;
}

export type BudgetMap = Record<string, number>;

export interface AppPreferences {
  privacyMode: boolean;
  biometricLock: boolean;
  secureScreen: boolean;
  autoCreditCashOnWithdraw: boolean;
  notificationsEnabled: boolean;
  githubRepo: string;
}

export interface SimCard {
  slot: number;
  carrier: string;
  subId: number;
}

export interface NativeSmsMessage {
  id: string;
  address: string;
  body: string;
  date: number;
  subId?: number;
}

export interface UpdateInfo {
  updateAvailable: boolean;
  currentVersion: string;
  latestVersion: string;
  tagName?: string;
  releaseNotes: string;
  downloadUrl: string;
  assetSize: number;
  assetName: string;
  expectedSha256: string;
  htmlUrl: string;
}
