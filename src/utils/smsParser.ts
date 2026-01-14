import type { ParseResult, TransactionData, TransactionType } from './types';
import { categorizeTransaction } from './categorizer';

export class SmsParser {
  // Helper to extract phone number from a string
  private static extractPhoneNumber(text: string): string | undefined {
    const phoneMatch = text.match(/(?:254|0)?(7\d{8})/); // Matches 2547XXXXXXXX or 07XXXXXXXX or 7XXXXXXXX
    if (phoneMatch) {
        // Standardize to 2547XXXXXXXX. Ensures 07XXXXXXXX becomes 2547XXXXXXXX and 2547XXXXXXXX remains as is.
        // The substring(phoneMatch[1].length - 9) handles cases where the match[1] might include '254' prefix already
        // ensuring we always get the last 9 digits after the '7'.
        return `254${phoneMatch[1].substring(phoneMatch[1].length - 9)}`; 
    }
    return undefined;
  }

  /**
   * Parses an SMS message to extract transaction details.
   * @param message The SMS body text.
   * @param sender The sender ID (e.g., "MPESA", "AirtelMoney").
   * @param fallbackDate Optional date from SMS metadata if body parsing fails.
   */
  static parse(message: string, sender: string, fallbackDate?: Date): ParseResult {
    let result: ParseResult = { success: false, error: 'Unsupported provider' };

    // Regex check is more robust for variations like "airtelmoney", "AirtelMoney", "MPESA", "M-PESA"
    if (/mpesa|m-pesa/i.test(sender)) {
      result = this.parseMpesa(message, fallbackDate);
    } else if (/airtel/i.test(sender)) {
      result = this.parseAirtel(message, fallbackDate);
    }

    // Apply smart categorization
    if (result.success && result.data) {
        // If the parser assigned a generic category (like 'Shopping' or 'Bills & Utilities'), try to be more specific
        const smartCategory = categorizeTransaction(result.data.otherParty, result.data.rawMessage);
        
        // Prefer the smart category if it found something (not 'Uncategorized')
        // OR if the parser's category was very generic
        if (smartCategory !== 'Uncategorized') {
            result.data.category = smartCategory;
        }
    }

    return result;
  }

  private static parseMpesa(message: string, fallbackDate?: Date): ParseResult {
    try {
      // 1. ID Extraction - Be more aggressive
      // Standard: "ABC1234567 Confirmed."
      // Short: "ABC1234567. Ksh"
      // Notification: "Confirmed. ABC1234567"
      let id = '';
      const idMatch = message.match(/\b([A-Z0-9]{10})\b/i); // M-Pesa IDs are strictly 10 chars
      if (idMatch) {
          id = idMatch[1].toUpperCase();
      }

      // 2. Amount Extraction - Support "Ksh 100" or "Ksh100" or "Ksh 100.00"
      const amountRegex = /(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
      const amountMatch = message.match(amountRegex);
      
      // 3. Date Extraction
      const dateRegex = /on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i;
      const dateMatch = message.match(dateRegex);
      
      let timestamp = fallbackDate || new Date();
      if (dateMatch) {
          const [, dateStr, timeStr] = dateMatch;
          timestamp = this.parseDate(dateStr, timeStr);
      }

      if (!amountMatch) {
          console.warn("Parse Fail: Amount not found", message.substring(0, 30));
          return { success: false, error: 'Amount missing' };
      }
      if (!id) {
          console.warn("Parse Fail: ID not found", message.substring(0, 30));
          return { success: false, error: 'Transaction ID missing' };
      }

      const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
      
      // 4. Balance & Cost
      const balanceRegex = /(?:Bal|Balance|New\s+M-PESA\s+balance)(?:\s+is|:|)\s+(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
      const costRegex = /(?:cost|Fee)(?:,|:)?\s+(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
      
      const balanceMatch = message.match(balanceRegex);
      const costMatch = message.match(costRegex);
      
      const balance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;
      const cost = costMatch ? parseFloat(costMatch[1].replace(/,/g, '')) : 0;
      
      let type: TransactionType = 'UNKNOWN';
      let otherParty = 'Unknown';
      let category = 'Uncategorized';
      let senderPhoneNumber: string | undefined;
      let recipientPhoneNumber: string | undefined;

      // 5. Type Logic
      if (message.includes('sent to')) {
        const match = message.match(/sent\s+to\s+(.+?)\s+(?:on|for)/i);
        otherParty = match ? match[1].trim() : 'Receiver';
        
        if (message.includes('for account')) {
          type = 'PAYBILL';
          category = 'Bills & Utilities';
        } else {
          type = 'SENT';
          category = 'Transfer';
        }
        recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (message.includes('paid to')) {
        type = 'BUY_GOODS';
         const match = message.match(/paid\s+to\s+(.+?)\.(?:\s+on|$)/i);
         otherParty = match ? match[1].trim() : 'Merchant';
         category = 'Shopping';
         recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (message.includes('received')) {
        type = 'RECEIVED';
        const match = message.match(/received\s+.*from\s+(.+?)(?:\s+on|$)/i);
        otherParty = match ? match[1].trim() : 'Sender';
        category = 'Income';
        senderPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
      } else if (message.toLowerCase().includes('withdraw')) {
        type = 'WITHDRAW';
        const match = message.match(/Withdraw\s+.*from\s+(.+?)\s+(?:New|on)/i);
        otherParty = match ? match[1].trim() : 'Agent';
        category = 'Withdrawal';
      } else if (message.includes('airtime')) {
          type = 'AIRTIME';
          otherParty = 'Safaricom';
          category = 'Airtime';
      }

      const data: TransactionData = {
        transactionId: id,
        provider: 'MPESA',
        type,
        amount,
        balance,
        otherParty,
        timestamp,
        rawMessage: message,
        transactionCost: cost,
        category,
        senderPhoneNumber,
        recipientPhoneNumber,
      };

      return { success: true, data };

    } catch (e: unknown) {
      return { success: false, error: String(e) };
    }
  }

  private static parseAirtel(message: string, fallbackDate?: Date): ParseResult {
     // Robust Implementation for Airtel
    try {
        console.log("Parsing Airtel Message:", message);
        
        // 1. ID Extraction
        let id = '';
        const idMatch = message.match(/(?:Txn\s*Id:|ID:|Ref:)\s*([A-Z0-9]+)/i);
        if (idMatch) {
            id = idMatch[1];
        } else {
             // Fallback: match first word if it looks like an ID (at least 6 chars, alphanumeric)
             // Allow dot/colon/space separator: "ID." or "ID " or "ID:"
             const startMatch = message.match(/^([A-Z0-9]{6,})[.:\s]+/i);
             if (startMatch && !['CONFIRMED', 'MESSAGE', 'YOUR'].includes(startMatch[1].toUpperCase())) {
                 id = startMatch[1];
             }
        }
        
        if (!id) {
             const anyId = message.match(/\b([A-Z0-9]{8,})\b/);
             if (anyId) id = anyId[1];
        }
        
        // 5. Date Extraction (Moved up for ID generation)
        let timestamp = fallbackDate || new Date();
        // Support YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, and D/M/YY
        const dateMatch = message.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})\s+(?:at\s+)?(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)/i);
        if (dateMatch) {
            let datePart = dateMatch[1];
            const timePart = dateMatch[2];
            
            // Normalize D/M/YY or DD-MM-YYYY to YYYY-MM-DD
            if (datePart.includes('/') || datePart.includes('-')) {
                const sep = datePart.includes('/') ? '/' : '-';
                const parts = datePart.split(sep);
                let day = parts[0];
                let month = parts[1];
                let year = parts[2];
                
                if (year.length === 2) year = '20' + year;
                
                // If the first part is 4 digits, it's YYYY-MM-DD (already standard)
                if (day.length !== 4) {
                     datePart = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
                }
            }
            
            timestamp = new Date(`${datePart} ${timePart}`);
            if (isNaN(timestamp.getTime())) {
                 timestamp = new Date(`${datePart}T${timePart.replace(/\s*(AM|PM)/i, '')}`);
            }
        }

        // Generate synthetic ID if missing (common for Balance Checks)
        if (!id) {
            id = `AIRTEL_${timestamp.getTime()}`;
        }
        
        // 2. Amount Extraction
        // Strategy: Match amount associated with a verb OR amount at start of message OR amount followed by verb.
        // 1. Verb ... Amount: "received KES 300", "paid KES 200"
        // 2. Amount ... Verb: "KES 500 sent"
        let amount = 0;
        // Regex for "Verb ... Amount"
        const verbFirstRegex = /(?:sent|received|paid|withdraw|airtime|cost)\s*(?:of)?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*([\d,]+\.?\d{0,2})/i;
        // Regex for "Amount ... Verb"
        const amountFirstRegex = /(?:KES|Ksh|Tsh|Ugx)\.?\s*([\d,]+\.?\d{0,2})\s*(?:sent|received|paid|withdraw|airtime|cost)/i;
        
        const verbMatch = message.match(verbFirstRegex);
        const amountFirstMatch = message.match(amountFirstRegex);
        
        if (verbMatch) {
            amount = parseFloat(verbMatch[1].replace(/,/g, ''));
        } else if (amountFirstMatch) {
            amount = parseFloat(amountFirstMatch[1].replace(/,/g, ''));
        }

        // 3. Balance Extraction (Modified to allow optional decimals & optional currency)
        // Matches: "Your Airtel Money balance is 627.00"
        const balanceRegex = /(?:Bal|Balance|New\s+Bal)(?:ance)?(?:\s*(?:is|:|available))?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*([\d,]+(?:\.\d+)?)/i;
        const balanceMatch = message.match(balanceRegex);
        const balance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;

        // 4. Cost Extraction (Modified to allow optional decimals)
        const costMatch = message.match(/(?:cost|charge|fee)\s*(?:is|:)?\s*(?:KES|Ksh|Tsh|Ugx)\.?\s*([\d,]+(?:\.\d+)?)/i);
        const transactionCost = costMatch ? parseFloat(costMatch[1].replace(/,/g, '')) : 0;


        // 6. Type & Party Determination
        let type: TransactionType = 'UNKNOWN';
        let otherParty = 'Unknown';
        let category = 'Uncategorized';
        let senderPhoneNumber: string | undefined;
        let recipientPhoneNumber: string | undefined;

        if (message.match(/transferred|sent/i)) {
            type = 'SENT';
             const match = message.match(/(?:transferred|sent)\s+(?:KES|Ksh)?.*?to\s+(.+?)(?:\s+on|\.|$)/i);
             otherParty = match ? match[1].trim() : 'Receiver';
             category = 'Transfer';
             recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
        } else if (message.match(/received/i)) {
            type = 'RECEIVED';
            const match = message.match(/received\s+(?:KES|Ksh)?.*?from\s+(.+?)(?:\s+on|\.|$)/i);
            otherParty = match ? match[1].trim() : 'Sender';
            category = 'Income';
            senderPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
        } else if (message.match(/paid/i)) {
            type = 'BUY_GOODS';
            const match = message.match(/paid\s+to\s+(.+?)(?:\.|on|$)/i);
             otherParty = match ? match[1].trim() : 'Merchant';
             category = 'Shopping';
             recipientPhoneNumber = SmsParser.extractPhoneNumber(otherParty);
        } else if (message.match(/airtime/i)) {
            type = 'AIRTIME';
            otherParty = 'Airtel';
            category = 'Airtime';
        } else if (message.match(/withdraw/i)) {
             type = 'WITHDRAW';
             category = 'Withdrawal';
        } else if (balance !== undefined && amount === 0) { // Keep existing balance check logic
            // Pure balance check
            category = 'Balance Check';
            otherParty = 'Airtel Money';
        }

        // If no type was determined and amount is 0 and it's not a balance check, it's likely a malformed message
        if (type === 'UNKNOWN' && amount === 0 && category !== 'Balance Check') {
            return { success: false, error: 'Could not determine transaction type or amount.' };
        }

        if (otherParty) {
            otherParty = otherParty.replace(/^(to|from)\s+/i, '').trim();
        }

        const lowerParty = otherParty.toLowerCase();
        if (lowerParty.includes('farhiya mohammed') || lowerParty.includes('mohammed ossre') || lowerParty.includes('dada')) {
            category = 'Family';
        }

         const data: TransactionData = {
            transactionId: id,
            provider: 'AIRTEL_MONEY',
            type,
            amount,
            balance,
            otherParty,
            timestamp,
            rawMessage: message,
            transactionCost,
            category,
            senderPhoneNumber,
            recipientPhoneNumber
        };
        return { success: true, data };

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return { success: false, error: errorMessage };
    }
  }

  private static parseDate(dateStr: string, timeStr: string): Date {
    // Handle D/M/YY or D/M/YYYY
    const dateParts = dateStr.split('/');
    const day = parseInt(dateParts[0]);
    const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed
    let year = parseInt(dateParts[2]);

    if (year < 100) year += 2000; // Assume 21st century

    // Handle 12-hour AM/PM time
    const timeParts = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!timeParts) return new Date(); // Fallback

    let hours = parseInt(timeParts[1]);
    const minutes = parseInt(timeParts[2]);
    const meridian = timeParts[3] ? timeParts[3].toUpperCase() : null;

    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;

    return new Date(year, month, day, hours, minutes);
  }
}
