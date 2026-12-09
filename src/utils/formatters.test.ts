import { describe, expect, it } from 'vitest';
import { formatCompactMoney, formatDisplayName, formatRelativeDay } from './formatters';

describe('formatters', () => {
  it('cleans ALL-CAPS SMS names, strips masked phone numbers, and preserves acronyms', () => {
    expect(formatDisplayName('SAFARICOM POSTPAID BUNDLES')).toBe('Safaricom Postpaid Bundles');
    expect(formatDisplayName('FARHIYA MOHAMMED 0710***209')).toBe('Farhiya Mohammed');
    expect(formatDisplayName('KPLC PREPAID')).toBe('KPLC Prepaid');
    expect(formatDisplayName('KCB M-PESA')).toBe('KCB M-Pesa');
    expect(formatDisplayName('Java House')).toBe('Java House');
    expect(formatDisplayName('')).toBe('Unknown');
  });

  it('formats relative day labels cleanly', () => {
    const now = new Date('2026-12-09T14:00:00Z');
    expect(formatRelativeDay(new Date('2026-12-09T09:00:00Z'), now)).toBe('Today');
    expect(formatRelativeDay(new Date('2026-12-08T19:00:00Z'), now)).toBe('Yesterday');
    expect(formatRelativeDay(new Date('2026-12-05T11:00:00Z'), now)).toBe('Sat, Dec 5');
    expect(formatRelativeDay(new Date('2025-11-20T11:00:00Z'), now)).toBe('Nov 20, 2025');
  });

  it('formats compact money strings cleanly and respects hidden mode', () => {
    expect(formatCompactMoney(16982)).toMatch(/^KES 17K|KES 17\.0K$/);
    expect(formatCompactMoney(50)).toBe('KES 50');
    expect(formatCompactMoney(16982, 'KES', true)).toBe('KES ••••');
  });
});
