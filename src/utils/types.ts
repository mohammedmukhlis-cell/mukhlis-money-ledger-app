export type TransactionType = 'SENT' | 'RECEIVED' | 'PAYBILL' | 'BUY_GOODS' | 'WITHDRAW' | 'AIRTIME' | 'UNKNOWN' | 'MANUAL_EXPENSE' | 'MANUAL_INCOME';

export interface TransactionData {
  transactionId: string;
  deviceId?: string; // Added device identifier
  provider: 'MPESA' | 'AIRTEL_MONEY' | 'CASH' | 'UNKNOWN';
  type: TransactionType;
  amount: number;
  balance?: number;
  otherParty: string;
  timestamp: Date;
  rawMessage: string;
  transactionCost?: number;
  category?: string; // e.g., 'Family', 'Business', 'Bills'
  senderPhoneNumber?: string;
  recipientPhoneNumber?: string;
}

export interface ParseResult {
  success: boolean;
  data?: TransactionData;
  error?: string;
}