import { describe, expect, it } from 'vitest';
import { SmsParser } from './smsParser';
import { isDuplicateTransaction, parseNotificationTransaction } from './notificationParser';

describe('SmsParser', () => {
  it('parses standard M-Pesa sent SMS with 07xx phone number and does not confuse phone for ID', () => {
    const msg =
      'UA12345678 Confirmed. Ksh1,500.00 sent to JANE DOE 0712345678 on 9/12/26 at 10:15 AM. New M-PESA balance is Ksh4,200.00. Transaction cost, Ksh23.00.';
    const res = SmsParser.parse(msg, 'MPESA');
    expect(res.success).toBe(true);
    expect(res.data?.transactionId).toBe('UA12345678');
    expect(res.data?.amount).toBe(1500);
    expect(res.data?.balance).toBe(4200);
    expect(res.data?.transactionCost).toBe(23);
    expect(res.data?.type).toBe('SENT');
    expect(res.data?.recipientPhoneNumber).toBe('254712345678');
  });

  it('normalizes 01xx Kenyan phone numbers cleanly', () => {
    const msg =
      'UB98765432 Confirmed. You have received Ksh2,400.00 from JOHN SMITH 0112345678 on 9/12/26 at 11:30 AM. New M-PESA balance is Ksh6,600.00.';
    const res = SmsParser.parse(msg, 'MPESA');
    expect(res.success).toBe(true);
    expect(res.data?.type).toBe('RECEIVED');
    expect(res.data?.senderPhoneNumber).toBe('254112345678');
    expect(res.data?.amount).toBe(2400);
  });

  it('parses Buy Goods merchant names containing dots without truncating', () => {
    const msg =
      'UC11223344 Confirmed. Ksh850.00 paid to NAIVAS LTD.. on 9/12/26 at 12:10 PM. New M-PESA balance is Ksh5,750.00. Transaction cost, Ksh0.00.';
    const res = SmsParser.parse(msg, 'MPESA');
    expect(res.success).toBe(true);
    expect(res.data?.type).toBe('BUY_GOODS');
    expect(res.data?.otherParty).toBe('NAIVAS LTD');
    expect(res.data?.category).toBe('Groceries');
  });

  it('parses Fuliza drawdown, M-Shwari transfer, and M-Pesa reversals', () => {
    const fuliza = SmsParser.parse(
      'UD11223344 Confirmed. Fuliza M-Pesa amount is Ksh 500.00. Access Fee charged Ksh 5.00. Total Fuliza M-Pesa outstanding amount is Ksh505.00.',
      'M-PESA',
    );
    expect(fuliza.success).toBe(true);
    expect(fuliza.data?.type).toBe('FULIZA');
    expect(fuliza.data?.transactionCost).toBe(5);
    expect(fuliza.data?.isInternalTransfer).toBe(true);

    const savings = SmsParser.parse(
      'UE11223344 Confirmed. Ksh2,000.00 transferred to M-Shwari account on 9/12/26 at 1:00 PM. New M-PESA balance is Ksh3,750.00.',
      'MPESA',
    );
    expect(savings.success).toBe(true);
    expect(savings.data?.type).toBe('SAVINGS_TRANSFER');
    expect(savings.data?.isInternalTransfer).toBe(true);

    const reversal = SmsParser.parse(
      'UF11223344 Confirmed. Reversal of transaction UC11223344 has been approved for Ksh850.00 on 9/12/26 at 2:00 PM. New M-PESA balance is Ksh4,600.00.',
      'MPESA',
    );
    expect(reversal.success).toBe(true);
    expect(reversal.data?.type).toBe('REVERSAL');
    expect(reversal.data?.amount).toBe(850);
  });

  it('rejects promotional spam without valid M-Pesa confirmation codes', () => {
    const spam = SmsParser.parse(
      'Win Ksh 100,000 today! Call 0700123456 now for your prize.',
      'MPESA',
    );
    expect(spam.success).toBe(false);
  });

  it('applies user custom category rules when provided', () => {
    const msg =
      'UG12345678 Confirmed. Ksh4,500.00 sent to FIBER HOME LINK for account 9012 on 9/12/26 at 3:00 PM. New M-PESA balance is Ksh100.00.';
    const res = SmsParser.parse(msg, 'MPESA', undefined, [
      { id: 'r1', keyword: 'fiber home', category: 'Utilities' },
    ]);
    expect(res.success).toBe(true);
    expect(res.data?.category).toBe('Utilities');
  });

  it('parses Airtel Money and Kenyan bank alerts', () => {
    const airtel = SmsParser.parse(
      'Txn Id: AT9876543. Confirmed. You have sent Ksh300.00 to ALEX KIPROP 0722000111 on 09/12/2026 at 14:20. Fee: Ksh0.00. Bal: Ksh1,200.00.',
      'AirtelMoney',
    );
    expect(airtel.success).toBe(true);
    expect(airtel.data?.provider).toBe('AIRTEL_MONEY');
    expect(airtel.data?.amount).toBe(300);

    const bank = SmsParser.parse(
      'Dear customer, KES 3,200.00 debited from your account at JAVA HOUSE WESTGATE. Available Balance is KES 45,000.00.',
      'KCB',
    );
    expect(bank.success).toBe(true);
    expect(bank.data?.provider).toBe('BANK');
    expect(bank.data?.amount).toBe(3200);
    expect(bank.data?.balance).toBe(45000);
  });

  it('parses notifications and deduplicates same-amount alerts within 2 minutes', () => {
    const now = new Date('2026-12-09T12:00:00Z').getTime();
    const gpay = parseNotificationTransaction({
      package: 'com.google.android.apps.walletnfcrel',
      title: 'Google Wallet',
      text: 'Paid $12.50 at Metro Transit',
      time: now,
    });
    expect(gpay).not.toBeNull();
    expect(gpay?.provider).toBe('GOOGLE_PAY');
    expect(gpay?.currency).toBe('USD');
    expect(gpay?.amount).toBe(12.5);

    expect(
      isDuplicateTransaction(
        { ...gpay!, transactionId: 'OTHER_ID', timestamp: new Date(now + 45_000) },
        [gpay!],
      ),
    ).toBe(true);
  });

  it('never returns NaN on comma-only or malformed Airtel/M-Pesa/Bank SMS messages', () => {
    const airtelMalformed = SmsParser.parse('You have sent, please try again later.', 'AIRTELMONEY');
    expect(airtelMalformed.success).toBe(false);

    const mpesaMalformed = SmsParser.parse('ABC123DEF Confirmed. Ksh , sent to someone.', 'MPESA');
    expect(mpesaMalformed.success).toBe(false);
  });
});
