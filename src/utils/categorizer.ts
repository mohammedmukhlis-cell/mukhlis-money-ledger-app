import type { CategoryRule } from './types';

export const LEDGER_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Utilities',
  'Airtime & Data',
  'Rent & Housing',
  'Health',
  'Shopping',
  'Entertainment',
  'Education',
  'Family & Friends',
  'Business',
  'Fees & Charges',
  'Savings & Investments',
  'Income',
  'Transfer',
  'Cash Withdrawal',
  'Uncategorized',
] as const;

export const DEFAULT_RULES: Record<string, string[]> = {
  'Food & Dining': [
    'kfc', 'java', 'chicken inn', 'pizza', 'restaurant', 'cafe', 'coffee',
    'bakery', 'burger', 'artcaffe', 'glovo', 'uber eats', 'bolt food', 'kibanda',
  ],
  Groceries: [
    'naivas', 'quickmart', 'carrefour', 'chandarana', 'cleanshelf', 'magunas',
    'supermarket', 'greenspoon', 'butchery', 'grocery', 'market',
  ],
  Transport: [
    'uber', 'bolt', 'little', 'indrive', 'taxi', 'matatu', 'fare', 'fuel',
    'shell', 'total', 'rubis', 'oilibya', 'ola', 'parking', 'expressway', 'sgr', 'madaraka',
  ],
  Utilities: [
    'kplc', 'kenya power', 'token', 'water', 'nairobi water', 'internet',
    'safaricom home', 'zuku', 'faiba', 'jtl', 'starlink', 'electricity', 'gas',
  ],
  'Airtime & Data': [
    'airtime', 'bundles', 'data bundle', 'safaricom', 'airtel', 'telkom',
  ],
  'Rent & Housing': [
    'rent', 'landlord', 'caretaker', 'apartment', 'service charge', 'estate',
  ],
  Health: [
    'chemist', 'pharmacy', 'hospital', 'clinic', 'doctor', 'medical',
    'health', 'sha', 'nhif', 'goodlife', 'my dawa', 'aga khan', 'mp shah',
  ],
  Shopping: [
    'jumia', 'kilimall', 'clothing', 'fashion', 'shoes', 'boutique',
    'store', 'shop', 'electronics', 'linda',
  ],
  Entertainment: [
    'netflix', 'spotify', 'youtube', 'cinema', 'movie', 'showmax', 'dstv',
    'gotv', 'apple', 'playstation', 'steam', 'twitch',
  ],
  Education: [
    'school', 'university', 'college', 'tuition', 'helb', 'books', 'library', 'exam',
  ],
  Business: [
    'pochi', 'supplier', 'wholesale', 'hardware', 'stock', 'printing',
  ],
  'Savings & Investments': [
    'm-shwari', 'mshwari', 'kcb m-pesa', 'zidi', 'mmf', 'sacco', 'sanlam', 'cic', 'savings',
  ],
};

export const categorizeTransaction = (
  otherParty: string,
  message: string,
  customRules: CategoryRule[] = [],
): string => {
  const lowerParty = otherParty.toLowerCase();
  const lowerMsg = message.toLowerCase();

  for (const rule of customRules) {
    const keyword = rule.keyword.trim().toLowerCase();
    if (!keyword) continue;
    if (lowerParty.includes(keyword) || lowerMsg.includes(keyword)) {
      return rule.category;
    }
  }

  for (const [category, keywords] of Object.entries(DEFAULT_RULES)) {
    if (keywords.some((k) => lowerParty.includes(k) || lowerMsg.includes(k))) {
      return category;
    }
  }

  return 'Uncategorized';
};
