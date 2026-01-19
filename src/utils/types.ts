export type TransactionType = 'SENT' | 'RECEIVED' | 'PAYBILL' | 'BUY_GOODS' | 'WITHDRAW' | 'AIRTIME' | 'UNKNOWN' | 'MANUAL_EXPENSE' | 'MANUAL_INCOME';

export interface TransactionData {
  transactionId: string;
  deviceId?: string; // Added device identifier
  provider: string; // Changed to string to support any provider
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
  
  // New fields for "The Watcher.int" overhaul
  isDeleted?: boolean; // Soft delete flag
  userLabel?: string; // User-defined name for the transaction
  groupId?: string; // For linking duplicate/related transactions
  originalBody?: string; // In case we modify rawMessage
}

export interface ParseResult {
  success: boolean;
  data?: TransactionData;
  error?: string;
}