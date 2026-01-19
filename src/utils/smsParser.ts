import type { ParseResult, TransactionType } from './types';
import { categorizeTransaction } from './categorizer';

export class SmsParser {
  private static extractPhoneNumber(text: string): string | undefined {
    const phoneMatch = text.match(/(?:254|0)?(7\d{8})/);
    if (phoneMatch) {
        return `254${phoneMatch[1].substring(phoneMatch[1].length - 9)}`; 
    }
    return undefined;
  }

  // Generates a consistent ID for transactions lacking a unique reference
  private static generateSyntheticId(amount: number, date: Date, type: TransactionType, sender: string): string {
      // Create a simplified timestamp string (minute precision) to group duplicates close in time
      const timeKey = `${date.getFullYear()}${date.getMonth()}${date.getDate()}${date.getHours()}${date.getMinutes()}`;
      return `SYNTH_${sender}_${type}_${amount}_${timeKey}`;
  }

  static parse(message: string, sender: string, fallbackDate?: Date): ParseResult {
    // 1. Try Specific Providers first
    if (/mpesa|m-pesa/i.test(sender)) {
      return this.enrich(this.parseMpesa(message, fallbackDate), message);
    } 
    if (/airtel/i.test(sender)) {
      return this.enrich(this.parseAirtel(message, fallbackDate), message);
    }
    
    // 2. Fallback to Generic Parser
    return this.enrich(this.parseGeneric(message, sender, fallbackDate), message);
  }

  private static enrich(result: ParseResult, rawMessage: string): ParseResult {
      if (result.success && result.data) {
          // Smart Categorization Override
          const smartCategory = categorizeTransaction(result.data.otherParty, rawMessage);
          if (smartCategory !== 'Uncategorized') {
              result.data.category = smartCategory;
          }
          // Ensure originalBody is set
          result.data.originalBody = rawMessage;
      }
      return result;
  }

  // --- Specific Parsers (kept for accuracy) ---

  private static parseMpesa(message: string, fallbackDate?: Date): ParseResult {
     // ... (Keep existing Mpesa logic but ensure it returns compatible structure)
     try {
        let id = '';
        const idMatch = message.match(/\b([A-Z0-9]{10})\b/i);
        if (idMatch) id = idMatch[1].toUpperCase();

        const amountRegex = /(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
        const amountMatch = message.match(amountRegex);
        
        const dateRegex = /on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s*(?:AM|PM)?)/i;
        const dateMatch = message.match(dateRegex);
        
        let timestamp = fallbackDate || new Date();
        if (dateMatch) {
            timestamp = this.parseDate(dateMatch[1], dateMatch[2]);
        }

        if (!amountMatch) return { success: false, error: 'Amount missing' };
        // Allow missing ID for old messages, generate synthetic later if needed? No, Mpesa usually has ID.
        // If no ID, we treat as failure for MPESA specific parser to allow fallback? 
        // Actually, Mpesa *always* has ID. If not, it's likely not a transaction SMS.
        if (!id) return { success: false, error: 'Transaction ID missing' };

        const amount = parseFloat(amountMatch[1].replace(/,/g, ''));
        
        const balanceRegex = /(?:Bal|Balance|New\s+M-PESA\s+balance)(?:\s+is|:|)\s+(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
        const costRegex = /(?:cost|Fee)(?:,|:)?\s+(?:Ksh|KES)\s*([\d,]+(?:\.\d{1,2})?)/i;
        const balanceMatch = message.match(balanceRegex);
        const costMatch = message.match(costRegex);
        const balance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;
        const cost = costMatch ? parseFloat(costMatch[1].replace(/,/g, '')) : 0;

        // Type Logic
        let type: TransactionType = 'UNKNOWN';
        let otherParty = 'Unknown';
        let category = 'Uncategorized';
        let senderPhoneNumber: string | undefined;
        let recipientPhoneNumber: string | undefined;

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
            recipientPhoneNumber = this.extractPhoneNumber(otherParty);
        } else if (message.includes('paid to')) {
            type = 'BUY_GOODS';
            const match = message.match(/paid\s+to\s+(.+?)\.(?:\s+on|$)/i);
            otherParty = match ? match[1].trim() : 'Merchant';
            category = 'Shopping';
            recipientPhoneNumber = this.extractPhoneNumber(otherParty);
        } else if (message.includes('received')) {
            type = 'RECEIVED';
            const match = message.match(/received\s+.*from\s+(.+?)(?:\s+on|$)/i);
            otherParty = match ? match[1].trim() : 'Sender';
            category = 'Income';
            senderPhoneNumber = this.extractPhoneNumber(otherParty);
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

        return {
            success: true,
            data: {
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
                recipientPhoneNumber
            }
        };

     } catch (e) {
         return { success: false, error: String(e) };
     }
  }

  private static parseAirtel(message: string, fallbackDate?: Date): ParseResult {
      // (Keep existing Airtel logic)
      try {
        let id = '';
        const idMatch = message.match(/(?:Txn\s*Id:|ID:|Ref:)\s*([A-Z0-9]+)/i);
        if (idMatch) id = idMatch[1];
        else {
             const startMatch = message.match(/^([A-Z0-9]{6,})[.:\s]+/i);
             if (startMatch && !['CONFIRMED', 'MESSAGE', 'YOUR'].includes(startMatch[1].toUpperCase())) {
                 id = startMatch[1];
             }
        }
        
        let timestamp = fallbackDate || new Date();
        const dateMatch = message.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4})\s+(?:at\s+)?(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)/i);
        if (dateMatch) {
             timestamp = this.parseGenericDate(dateMatch[0]);
        }

        // Generate synthetic ID if missing
        const isSyntheticId = !id;
        
        let amount = 0;
        const verbFirstRegex = /(?:sent|received|paid|withdraw|airtime|cost)\s*(?:of)?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*([\d,]+\.?\d{0,2})/i;
        const amountFirstRegex = /(?:KES|Ksh|Tsh|Ugx)\.?\s*([\d,]+\.?\d{0,2})\s*(?:sent|received|paid|withdraw|airtime|cost)/i;
        
        const verbMatch = message.match(verbFirstRegex);
        const amountFirstMatch = message.match(amountFirstRegex);
        
        if (verbMatch) amount = parseFloat(verbMatch[1].replace(/,/g, ''));
        else if (amountFirstMatch) amount = parseFloat(amountFirstMatch[1].replace(/,/g, ''));

        const balanceMatch = message.match(/(?:Bal|Balance|New\s+Bal)(?:ance)?(?:\s*(?:is|:|available))?\s*(?:KES|Ksh|Tsh|Ugx)?\.?\s*([\d,]+(?:\.\d+)?)/i);
        const balance = balanceMatch ? parseFloat(balanceMatch[1].replace(/,/g, '')) : undefined;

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
             recipientPhoneNumber = this.extractPhoneNumber(otherParty);
        } else if (message.match(/received/i)) {
            type = 'RECEIVED';
            const match = message.match(/received\s+(?:KES|Ksh)?.*?from\s+(.+?)(?:\s+on|\.|$)/i);
            otherParty = match ? match[1].trim() : 'Sender';
            category = 'Income';
            senderPhoneNumber = this.extractPhoneNumber(otherParty);
        } else if (message.match(/paid/i)) {
            type = 'BUY_GOODS';
            const match = message.match(/paid\s+to\s+(.+?)(?:\.|on|$)/i);
             otherParty = match ? match[1].trim() : 'Merchant';
             category = 'Shopping';
             recipientPhoneNumber = this.extractPhoneNumber(otherParty);
        } else if (message.match(/airtime/i)) {
            type = 'AIRTIME';
            otherParty = 'Airtel';
            category = 'Airtime';
        } else if (message.match(/withdraw/i)) {
             type = 'WITHDRAW';
             category = 'Withdrawal';
        } else if (balance !== undefined && amount === 0) {
            category = 'Balance Check';
            otherParty = 'Airtel Money';
        }
        
        if (otherParty) otherParty = otherParty.replace(/^(to|from)\s+/i, '').trim();

        if (isSyntheticId) {
            id = this.generateSyntheticId(amount, timestamp, type, 'AIRTEL');
        }

        return {
            success: true,
            data: {
                transactionId: id,
                provider: 'AIRTEL_MONEY',
                type,
                amount,
                balance,
                otherParty,
                timestamp,
                rawMessage: message,
                category,
                senderPhoneNumber,
                recipientPhoneNumber
            }
        };
      } catch (e) { return { success: false, error: String(e) }; }
  }

  // --- GENERIC PARSER ---
  private static parseGeneric(message: string, sender: string, fallbackDate?: Date): ParseResult {
      try {
          // 1. Amount Extraction (Look for Currency Symbols or generic decimal patterns near keywords)
          // Currencies: KES, Ksh, Tsh, Ugx, $, USD, EUR, £
          const currencyRegex = /(?:KES|Ksh|Tsh|Ugx|\$|USD|EUR|£)\s*([\d,]+(?:\.\d{1,2})?)/i;
          const genericAmountRegex = /(?:sent|paid|received|debited|credited|withdrawn).*?([\d,]+\.\d{2})/i; // Look for standard 2-decimal amounts near verbs
          
          let amount = 0;
          let amountMatch = message.match(currencyRegex);
          if (!amountMatch) amountMatch = message.match(genericAmountRegex);
          
          if (amountMatch) {
              amount = parseFloat(amountMatch[1].replace(/,/g, ''));
          } else {
              // Failed to find amount, probably not a transaction
              return { success: false, error: 'No amount found in generic message' };
          }

          // 2. Date Extraction
          let timestamp = fallbackDate || new Date();
          // Try standard formats
          const dateMatch = message.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})/);
          const timeMatch = message.match(/(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)/i);
          
          if (dateMatch && timeMatch) {
             timestamp = this.parseGenericDate(`${dateMatch[0]} ${timeMatch[0]}`);
          }

          // 3. Type Determination
          let type: TransactionType = 'UNKNOWN';
          let otherParty = 'Unknown';
          const lowerMsg = message.toLowerCase();

          if (lowerMsg.includes('sent') || lowerMsg.includes('debited') || lowerMsg.includes('paid')) {
              type = 'SENT'; // Broad assumption, user can refine
              if (lowerMsg.includes('debited')) otherParty = 'Bank Account';
              else otherParty = 'Recipient';
          } else if (lowerMsg.includes('received') || lowerMsg.includes('credited') || lowerMsg.includes('deposit')) {
              type = 'RECEIVED';
              otherParty = 'Sender';
          } else if (lowerMsg.includes('withdraw')) {
              type = 'WITHDRAW';
          } else if (lowerMsg.includes('balance')) {
              // Just a balance update?
              if (amount === 0) type = 'UNKNOWN'; // Or a specific Balance type?
          }

          // 4. Balance Extraction
          const balanceRegex = /(?:Avail|Available|New)?\s*Bal(?:ance)?.*?(?:KES|Ksh|\$)?\s*([\d,]+\.\d{2})/i;
          const balMatch = message.match(balanceRegex);
          const balance = balMatch ? parseFloat(balMatch[1].replace(/,/g, '')) : undefined;

          // 5. ID Extraction (Look for "Ref:", "Txn:", or long alphanumeric strings)
          let id = '';
          const idMatch = message.match(/(?:Ref|Txn|Id)[:\s#]+([A-Z0-9]{6,})/i);
          if (idMatch) id = idMatch[1];
          else {
              // Synthetic ID
              id = this.generateSyntheticId(amount, timestamp, type, sender);
          }

          return {
              success: true,
              data: {
                  transactionId: id,
                  provider: sender || 'GENERIC',
                  type,
                  amount,
                  balance,
                  otherParty,
                  timestamp,
                  rawMessage: message,
                  category: 'Uncategorized', // Let the categorizer or user fix this
              }
          };

      } catch (e) {
          return { success: false, error: String(e) };
      }
  }

  // Helpers
  private static parseDate(dateStr: string, timeStr: string): Date {
      // M-Pesa style: DD/MM/YYYY HH:MM AM/PM
      const parts = dateStr.split('/');
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      let year = parseInt(parts[2], 10);
      if (year < 100) year += 2000;
      
      const timeParts = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (!timeParts) return new Date();
      
      let hours = parseInt(timeParts[1], 10);
      const minutes = parseInt(timeParts[2], 10);
      const meridian = timeParts[3]?.toUpperCase();
      
      if (meridian === 'PM' && hours < 12) hours += 12;
      if (meridian === 'AM' && hours === 12) hours = 0;
      
      return new Date(year, month, day, hours, minutes);
  }

  private static parseGenericDate(dateString: string): Date {
      const date = new Date(dateString);
      if (!isNaN(date.getTime())) return date;
      return new Date(); // Fail safe
  }
}