import { describe, expect, it } from 'vitest';
import { escapeCsvCell, generateCsv } from './db';
import type { TransactionData } from './types';

describe('CSV escaping & generation', () => {
  it('escapes commas, quotes, and newlines per RFC-4180', () => {
    expect(escapeCsvCell('NAIVAS, LTD')).toBe('"NAIVAS, LTD"');
    expect(escapeCsvCell('She said "paid"')).toBe('"She said ""paid"""');
    expect(escapeCsvCell('Line1\nLine2')).toBe('"Line1\nLine2"');
  });

  it('produces valid multi-column rows without breaking on commas', () => {
    const tx: TransactionData = {
      transactionId: 'UA12345678',
      provider: 'MPESA',
      type: 'BUY_GOODS',
      amount: 1250,
      currency: 'KES',
      balance: 3000,
      otherParty: 'JAVA HOUSE, WESTLANDS',
      timestamp: new Date('2026-12-09T10:00:00Z'),
      rawMessage: 'Paid',
      transactionCost: 0,
      category: 'Food & Dining',
    };
    const csv = generateCsv([tx]);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"JAVA HOUSE, WESTLANDS"');
  });
});
