import { describe, it, expect } from 'vitest';
import { SmsParser } from './smsParser';

describe('SmsParser', () => {
  describe('MPESA Parsing', () => {
    it('should parse a standard SENT transaction', () => {
      const msg = 'SE65T8GHT1 Confirmed. Ksh1,500.00 sent to JOHN DOE 0712345678 on 15/1/24 at 1:00 PM. New M-PESA balance is Ksh5,000.00. Transaction cost, Ksh25.00.';
      const result = SmsParser.parse(msg, 'MPESA');

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      if (result.data) {
        expect(result.data.transactionId).toBe('SE65T8GHT1');
        expect(result.data.type).toBe('SENT');
        expect(result.data.amount).toBe(1500.00);
        expect(result.data.otherParty).toBe('JOHN DOE 0712345678');
        expect(result.data.balance).toBe(5000.00);
        expect(result.data.transactionCost).toBe(25.00);
        expect(result.data.recipientPhoneNumber).toBe('254712345678');
        expect(result.data.senderPhoneNumber).toBeUndefined();
        // Date check: 15 Jan 2024 13:00
        expect(result.data.timestamp.getFullYear()).toBe(2024);
        expect(result.data.timestamp.getMonth()).toBe(0); // Jan is 0
        expect(result.data.timestamp.getDate()).toBe(15);
        expect(result.data.timestamp.getHours()).toBe(13);
      }
    });

    it('should parse a RECEIVED transaction', () => {
      const msg = 'SE65T8GHT2 Confirmed. You have received Ksh2,000.00 from ALICE SMITH 0722123456 on 16/1/24 at 10:30 AM. New M-PESA balance is Ksh7,000.00.';
      const result = SmsParser.parse(msg, 'MPESA');

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.type).toBe('RECEIVED');
        expect(result.data.amount).toBe(2000.00);
        expect(result.data.otherParty).toBe('ALICE SMITH 0722123456');
        expect(result.data.senderPhoneNumber).toBe('254722123456');
        expect(result.data.recipientPhoneNumber).toBeUndefined();
      }
    });

    it('should parse a PAYBILL transaction', () => {
      const msg = 'SE65T8GHT3 Confirmed. Ksh500.00 sent to KPLC PREPAID for account 123456789 on 17/1/24 at 8:00 PM. New M-PESA balance is Ksh6,500.00. Transaction cost, Ksh0.00.';
      const result = SmsParser.parse(msg, 'MPESA');

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.type).toBe('PAYBILL');
        expect(result.data.amount).toBe(500.00);
        expect(result.data.otherParty).toBe('KPLC PREPAID');
        expect(result.data.recipientPhoneNumber).toBeUndefined(); // Paybill usually no phone number
      }
    });

    it('should parse a BUY GOODS transaction', () => {
      // Note the period after the merchant name which is common
      const msg = 'SE65T8GHT4 Confirmed. Ksh1,200.00 paid to NAIVAS SUPERMARKET. on 18/1/24 at 5:45 PM. New M-PESA balance is Ksh5,300.00. Transaction cost, Ksh0.00.';
      const result = SmsParser.parse(msg, 'MPESA');

      expect(result.success).toBe(true);
      if (result.data) {
        expect(result.data.type).toBe('BUY_GOODS');
        expect(result.data.amount).toBe(1200.00);
        expect(result.data.otherParty).toBe('NAIVAS SUPERMARKET');
        expect(result.data.recipientPhoneNumber).toBeUndefined(); // Buy Goods usually no phone number
      }
    });

    it('should parse a SENT self-transaction message and extract recipient phone number', () => {
        const msg = 'V3HMDJU4MC6. Ksh 100 sent to MUKHLIS MOHAMMED 254706444514 on 13/01/26 at 01:45 PM. Fee: Ksh 0. Bal: Ksh 627.0. Receiving TID: UADEL3PUKC.';
        const result = SmsParser.parse(msg, 'MPESA');

        expect(result.success).toBe(true);
        if (result.data) {
            expect(result.data.type).toBe('SENT');
            expect(result.data.amount).toBe(100.00);
            expect(result.data.recipientPhoneNumber).toBe('254706444514');
        }
    });

    it('should parse a RECEIVED self-transaction message and extract sender phone number', () => {
        const msg = 'UADEL3PUKC Confirmed. You have received Ksh100.00 from AIRTEL MONEY - Medina Osore 782998182 on 13/1/26 at 1:45 PM New M-PESA balance is Ksh107.05. Buy goods with M-PESA.';
        const result = SmsParser.parse(msg, 'MPESA');

        expect(result.success).toBe(true);
        if (result.data) {
            expect(result.data.type).toBe('RECEIVED');
            expect(result.data.amount).toBe(100.00);
            expect(result.data.senderPhoneNumber).toBe('254782998182');
        }
    });
    
    it('should handle invalid messages gracefully', () => {
        const msg = 'This is not a transaction message';
        const result = SmsParser.parse(msg, 'MPESA');
        expect(result.success).toBe(false);
    });
  });

  describe('Airtel Money Parsing', () => {
      it('should return error for malformed airtel message', () => {
          const msg = 'Not a real message';
          const result = SmsParser.parse(msg, 'AirtelMoney');
          expect(result.success).toBe(false);
      });

      it('should parse a standard Airtel SENT transaction and extract recipient phone number', () => {
          const msg = 'VFR2B5J0L. Confirmed. KES 500.00 sent to JANE DOE 0731000111 on 13/01/26 at 09:30 AM. Bal: KES 1200.00. Txn cost: KES 15.';
          const result = SmsParser.parse(msg, 'AirtelMoney');

          expect(result.success).toBe(true);
          if (result.data) {
              expect(result.data.type).toBe('SENT');
              expect(result.data.amount).toBe(500.00);
              expect(result.data.otherParty).toBe('JANE DOE 0731000111');
              expect(result.data.recipientPhoneNumber).toBe('254731000111');
              expect(result.data.senderPhoneNumber).toBeUndefined();
          }
      });

      it('should parse a standard Airtel RECEIVED transaction and extract sender phone number', () => {
          const msg = 'VFR2B5J0M. Confirmed. You have received KES 300.00 from MARK STONE 0789123456 on 13/01/26 at 10:00 AM. New Balance: KES 1500.00.';
          const result = SmsParser.parse(msg, 'AirtelMoney');

          expect(result.success).toBe(true);
          if (result.data) {
              expect(result.data.type).toBe('RECEIVED');
              expect(result.data.amount).toBe(300.00);
              expect(result.data.otherParty).toBe('MARK STONE 0789123456');
              expect(result.data.senderPhoneNumber).toBe('254789123456');
              expect(result.data.recipientPhoneNumber).toBeUndefined();
          }
      });
  });
});
