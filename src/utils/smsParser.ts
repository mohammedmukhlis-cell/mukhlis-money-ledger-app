import type { CategoryRule, ParseResult, TransactionData, TransactionType } from './types';
import { categorizeTransaction } from './categorizer';

const BANK_SENDER_REGEX = /(EQUITY|KCB|CO-?OP|NCBA|LOOP|ABSA|I&M|STANBIC|FAMILY\s*BANK|DTB|SCB)/i;

const cleanParty = (raw: string, fallback: string): string => {
  const cleaned = raw.replace(/\.+$/, '').replace(/\s+/g, ' ').trim();
  return cleaned || fallback;
};

export class SmsParser {
  static extractPhoneNumber(text: string): string | undefined {
    const phoneMatch = text.match(/(?:254|0)?([71]\d{8})\b/);
    if (phoneMatch) {
      return `254${phoneMatch[1]}`;
    }
    return undefined;
  }

  static parse(
    message: string,
    sender: string,
    fallbackDate?: Date,
    customRules: CategoryRule[] = [],
  ): ParseResult {
    let result: ParseResult = { success: false, error: 'Unsupported provider' };

    if (/m-?pesa|mpesa|fuliza/i.test(sender)) {
      result = this.parseMpesa(message, fallbackDate);
    } else if (/airtel/i.test(sender)) {
      result = this.parseAirtel(message, fallbackDate);
    } else if (BANK_SENDER_REGEX.test(sender) || BANK_SENDER_REGEX.test(message.slice(0, 60))) {
      result = this.parseBank(message, sender, fallbackDate);
    }

    if (result.success && result.data) {
      const smartCategory = categorizeTransaction(
        result.data.otherParty,
        result.data.rawMessage,
        customRules,
      );
      if (smartCategory !== 'Uncategorized') {
        result.data.category = smartCategory;
      }
    }

    return result;
  }

  private static parseMpesa(message: string, fallbackDate?: Date): ParseResult {
    try {
      const isTransactional =
        /\bConfirmed\b|Status:\s*Sent|Status:\s*Paid|\breceived\b|\breversal\b|\breversed\b|\bFuliza\b/i.test(
          message,
        );
      if (!isTransactional) {
        return { success: false, error: 'Not a recognized M-Pesa transaction message' };
      }

      const idMatch =
        message.match(/^([A-Z][A-Z0-9]{9})\b/i) ||
        message.match(/Confirmed\.?\s+([A-Z][A-Z0-9]{9})\b/i) ||
        message.match(/\b([A-Z][A-Z0-9]{9})\b/);
      if (!idMatch) {
        return { success: false, error: 'Invalid M-Pesa ID' };
      }
      const id = idMatch[1].toUpperCase();

      const amountMatch = message.match(/(?:Ksh|KES)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
      if (!amountMatch) {
        return { success: false, error: 'Amount missing' };
      }
      const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      if (!Number.isFinite(amount) || amount < 0) {
        return { success: false, error: 'Invalid amount' };
      }

      const dateMatch = message.match(
        /on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i,
      );
      const timestamp = dateMatch ? this.parseDate(dateMatch[1], dateMatch[2]) : fallbackDate || new Date();

      const balanceMatch = message.match(
        /(?:New\s+M-?PESA\s+balance(?:\s+is)?|Bal(?:ance)?(?:\s+is)?)\s*:?\s*(?:Ksh|KES)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );
      const costMatch = message.match(
        /(?:Transaction\s+cost|Access\s+Fee\s+charged|cost|Fee)[,:]?\s*(?:Ksh|KES)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );

      const rawBalance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;
      const balance = rawBalance !== undefined && Number.isFinite(rawBalance) ? rawBalance : undefined;
      const rawCost = costMatch ? parseFloat(costMatch[1].replace(/,/g, '')) : 0;
      const cost = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : 0;

      const lower = message.toLowerCase();
      let type: TransactionType = 'UNKNOWN';
      let otherParty = 'Unknown';
      let category = 'Uncategorized';
      let senderPhoneNumber: string | undefined;
      let recipientPhoneNumber: string | undefined;
      let isInternalTransfer = false;

      if (lower.includes('reversal') || lower.includes('reversed')) {
        type = 'REVERSAL';
        otherParty = 'M-Pesa Reversal';
        category = 'Transfer';
      } else if (lower.includes('fuliza m-pesa amount is')) {
        type = 'FULIZA';
        otherParty = 'Fuliza M-Pesa';
        category = 'Transfer';
        isInternalTransfer = true;
      } else if (lower.includes('pay your outstanding fuliza') || lower.includes('repay your fuliza')) {
        type = 'FULIZA_REPAY';
        otherParty = 'Fuliza Repayment';
        category = 'Transfer';
        isInternalTransfer = true;
      } else if (lower.includes('m-shwari') || lower.includes('mshwari') || lower.includes('kcb m-pesa')) {
        type = 'SAVINGS_TRANSFER';
        otherParty = lower.includes('kcb m-pesa') ? 'KCB M-Pesa' : 'M-Shwari';
        category = 'Savings & Investments';
        isInternalTransfer = true;
      } else if (lower.includes('pochi')) {
        type = 'POCHI';
        const match = message.match(/(?:sent|paid)\s+to\s+(.+?)\s+on\s+\d/i);
        otherParty = match ? cleanParty(match[1], 'Pochi Merchant') : 'Pochi Merchant';
        category = 'Shopping';
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (lower.includes('sent to')) {
        const match =
          message.match(/sent\s+to\s+(.+?)\s+for\s+account\b/i) ||
          message.match(/sent\s+to\s+(.+?)\s+on\s+\d{1,2}\//i) ||
          message.match(/sent\s+to\s+(.+?)\s+(?:on|for)/i);
        otherParty = match ? cleanParty(match[1], 'Receiver') : 'Receiver';

        if (lower.includes('for account')) {
          type = 'PAYBILL';
          category = 'Utilities';
        } else {
          type = 'SENT';
          category = 'Transfer';
        }
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (lower.includes('paid to')) {
        type = 'BUY_GOODS';
        const match =
          message.match(/paid\s+to\s+(.+?)(?:\.\s*on|\s+on)\s+\d{1,2}\//i) ||
          message.match(/paid\s+to\s+(.+?)\.\s*(?:New|Transaction|$)/i);
        otherParty = match ? cleanParty(match[1], 'Merchant') : 'Merchant';
        category = 'Shopping';
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (lower.includes('received')) {
        type = 'RECEIVED';
        const match = message.match(/received\s+.*?\bfrom\s+(.+?)(?:\s+on\s+\d{1,2}\/|\.\s*New|$)/i);
        otherParty = match ? cleanParty(match[1], 'Sender') : 'Sender';
        category = 'Income';
        senderPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (lower.includes('withdraw')) {
        type = 'WITHDRAW';
        const match = message.match(/Withdraw\s+.*?\bfrom\s+(.+?)(?:\s+New|\s+on\s+\d|$)/i);
        otherParty = match ? cleanParty(match[1], 'M-Pesa Agent') : 'M-Pesa Agent';
        category = 'Cash Withdrawal';
      } else if (lower.includes('give ksh') || lower.includes('cash to') || lower.includes('deposited')) {
        type = 'DEPOSIT';
        const match = message.match(/(?:cash\s+to|deposited(?:\s+at)?)\s+(.+?)(?:\s+New|\s+on\s+\d|$)/i);
        otherParty = match ? cleanParty(match[1], 'M-Pesa Agent') : 'M-Pesa Agent';
        category = 'Transfer';
      } else if (lower.includes('airtime') || lower.includes('bundle') || lower.includes('minutes')) {
        type = 'AIRTIME';
        otherParty = 'Safaricom';
        category = 'Airtime & Data';
      }

      const data: TransactionData = {
        transactionId: id,
        provider: 'MPESA',
        type,
        amount,
        currency: 'KES',
        balance,
        otherParty,
        timestamp,
        rawMessage: message,
        transactionCost: cost,
        category,
        senderPhoneNumber,
        recipientPhoneNumber,
        isInternalTransfer,
        source: 'SMS',
      };

      return { success: true, data };
    } catch (e: unknown) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  private static parseAirtel(message: string, fallbackDate?: Date): ParseResult {
    try {
      let id = '';
      const idMatch = message.match(/(?:Txn\s*Id:|ID:|Ref:)\s*([A-Z0-9]{6,})/i);
      if (idMatch) {
        id = idMatch[1].toUpperCase();
      } else {
        const startMatch = message.match(/^([A-Z][A-Z0-9]{5,})[.:\s]+/i);
        if (startMatch && !['CONFIRMED', 'MESSAGE', 'DEAR'].includes(startMatch[1].toUpperCase())) {
          id = startMatch[1].toUpperCase();
        }
      }

      if (!id) {
        const anyId = message.match(/\b([A-Z][A-Z0-9]{7,})\b/);
        if (anyId) id = anyId[1];
      }

      let timestamp = fallbackDate || new Date();
      const dateMatch = message.match(
        /(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\s+(?:at\s+)?(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)/i,
      );
      if (dateMatch) {
        let datePart = dateMatch[1];
        const timePart = dateMatch[2];
        if (datePart.includes('/') || datePart.includes('-')) {
          const sep = datePart.includes('/') ? '/' : '-';
          const parts = datePart.split(sep);
          const day = parts[0];
          const month = parts[1];
          let year = parts[2];
          if (year && year.length === 2) year = `20${year}`;
          if (day.length !== 4 && year) {
            datePart = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
          }
        }
        const parsed = new Date(`${datePart} ${timePart}`);
        if (!Number.isNaN(parsed.getTime())) {
          timestamp = parsed;
        }
      }

      let amount = 0;
      const verbMatch = message.match(
        /(?:sent|received|paid|withdraw|airtime)\s*(?:of)?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );
      const amountFirstMatch = message.match(
        /(?:KES|Ksh|Tsh|Ugx)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*(?:sent|received|paid|withdraw|airtime)/i,
      );
      if (verbMatch) {
        amount = parseFloat(verbMatch[1].replace(/,/g, ''));
      } else if (amountFirstMatch) {
        amount = parseFloat(amountFirstMatch[1].replace(/,/g, ''));
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        return { success: false, error: 'Invalid or missing Airtel amount' };
      }

      const balanceMatch = message.match(
        /(?:Bal|Balance|New\s+Bal)(?:ance)?(?:\s*(?:is|:|available))?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );
      const rawBalance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;
      const balance = rawBalance !== undefined && Number.isFinite(rawBalance) ? rawBalance : undefined;

      const costMatch = message.match(
        /(?:cost|charge|fee)\s*(?:is|:)?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );
      const rawCost = costMatch ? parseFloat(costMatch[1].replace(/,/g, '')) : 0;
      const transactionCost = Number.isFinite(rawCost) && rawCost >= 0 ? rawCost : 0;

      let type: TransactionType = 'UNKNOWN';
      let otherParty = 'Unknown';
      let category = 'Uncategorized';
      let senderPhoneNumber: string | undefined;
      let recipientPhoneNumber: string | undefined;

      if (/transferred|sent/i.test(message)) {
        type = 'SENT';
        const match = message.match(/(?:transferred|sent)\s+(?:KES|Ksh)?.*?to\s+(.+?)(?:\s+on\s+\d|\.|$)/i);
        otherParty = match ? cleanParty(match[1], 'Receiver') : 'Receiver';
        category = 'Transfer';
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (/received/i.test(message)) {
        type = 'RECEIVED';
        const match = message.match(/received\s+(?:KES|Ksh)?.*?from\s+(.+?)(?:\s+on\s+\d|\.|$)/i);
        otherParty = match ? cleanParty(match[1], 'Sender') : 'Sender';
        category = 'Income';
        senderPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (/paid/i.test(message)) {
        type = 'BUY_GOODS';
        const match = message.match(/paid\s+(?:.*?\s+)?to\s+(.+?)(?:\s+on\s+\d|\.|$)/i);
        otherParty = match ? cleanParty(match[1], 'Merchant') : 'Merchant';
        category = 'Shopping';
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (/airtime|bundle/i.test(message)) {
        type = 'AIRTIME';
        otherParty = 'Airtel';
        category = 'Airtime & Data';
      } else if (/withdraw/i.test(message)) {
        type = 'WITHDRAW';
        otherParty = 'Airtel Agent';
        category = 'Cash Withdrawal';
      }

      if (type === 'UNKNOWN' && amount === 0) {
        return { success: false, error: 'Could not determine Airtel transaction type or amount' };
      }

      if (!id) {
        id = `AIRTEL_${timestamp.getTime()}_${Math.round(amount * 100)}`;
      }

      otherParty = otherParty.replace(/^(to|from)\s+/i, '').trim() || 'Unknown';

      return {
        success: true,
        data: {
          transactionId: id,
          provider: 'AIRTEL_MONEY',
          type,
          amount,
          currency: 'KES',
          balance,
          otherParty,
          timestamp,
          rawMessage: message,
          transactionCost,
          category,
          senderPhoneNumber,
          recipientPhoneNumber,
          source: 'SMS',
        },
      };
    } catch (e: unknown) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  private static parseBank(message: string, sender: string, fallbackDate?: Date): ParseResult {
    try {
      const amountMatch = message.match(/(?:KES|Ksh|USD|EUR|GBP)\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i);
      if (!amountMatch) {
        return { success: false, error: 'Bank amount not found' };
      }
      const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      if (!Number.isFinite(amount) || amount < 0) {
        return { success: false, error: 'Invalid bank amount' };
      }
      const currencyMatch = message.match(/\b(KES|Ksh|USD|EUR|GBP)\b/i);
      const currency = currencyMatch
        ? currencyMatch[1].toUpperCase() === 'KSH'
          ? 'KES'
          : currencyMatch[1].toUpperCase()
        : 'KES';

      const isIncome = /credited|received|deposit(?:ed)?/i.test(message);
      const isExpense = /debited|paid|withdrawn|spent|transfer(?:red)?\s+(?:to|from)|purchase/i.test(message);
      if (!isIncome && !isExpense) {
        return { success: false, error: 'Not a transactional bank alert' };
      }

      const type: TransactionType = isIncome
        ? 'RECEIVED'
        : /withdraw/i.test(message)
          ? 'WITHDRAW'
          : 'BUY_GOODS';

      const balMatch = message.match(
        /(?:Avl\.?\s*Bal|Available\s+Balance|Bal(?:ance)?)(?:\s*is|:)?\s*(?:KES|Ksh|USD|EUR|GBP)?\.?\s*(\d[\d,]*(?:\.\d{1,2})?)/i,
      );
      const rawBalance = balMatch ? parseFloat(balMatch[1].replace(/,/g, '')) : undefined;
      const balance = rawBalance !== undefined && Number.isFinite(rawBalance) ? rawBalance : undefined;

      const partyMatch =
        message.match(/(?:to|from|at|for)\s+([A-Za-z0-9\s.&'-]{2,40})(?:\s+on|\.|,|$)/i);
      const bankName = sender.trim() || 'Bank';
      const otherParty = partyMatch ? cleanParty(partyMatch[1], bankName) : bankName;
      const timestamp = fallbackDate || new Date();

      let hash = 0;
      for (let i = 0; i < message.length; i++) {
        hash = (hash * 31 + message.charCodeAt(i)) | 0;
      }

      return {
        success: true,
        data: {
          transactionId: `BANK_${timestamp.getTime()}_${Math.abs(hash)}`,
          provider: 'BANK',
          accountName: bankName,
          type,
          amount,
          currency,
          balance,
          otherParty,
          timestamp,
          rawMessage: message,
          transactionCost: 0,
          category: isIncome ? 'Income' : 'Shopping',
          source: 'SMS',
        },
      };
    } catch (e: unknown) {
      return { success: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  private static parseDate(dateStr: string, timeStr: string): Date {
    const dateParts = dateStr.split('/');
    const day = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10) - 1;
    let year = parseInt(dateParts[2], 10);
    if (year < 100) year += 2000;

    const timeParts = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!timeParts) return new Date();

    let hours = parseInt(timeParts[1], 10);
    const minutes = parseInt(timeParts[2], 10);
    const meridian = timeParts[3] ? timeParts[3].toUpperCase() : null;

    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;

    return new Date(year, month, day, hours, minutes);
  }
}
