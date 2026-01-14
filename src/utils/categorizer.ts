// src/utils/categorizer.ts

export const DEFAULT_RULES: Record<string, string[]> = {
    'Food & Dining': [
      'kfc', 'java', 'chicken', 'pizza', 'restaurant', 'cafe', 'coffee', 
      'bread', 'bakery', 'burger', 'artcaffe', 'glovo', 'uber eats', 'bolt food',
      'naivas', 'quickmart', 'carrefour', 'supermarket', 'chowdeck'
    ],
    'Transport': [
      'uber', 'bolt', 'little', 'taxi', 'matatu', 'fare', 'fuel', 'shell', 
      'total', 'rubis', 'oil', 'parking', 'ncts', 'expressway'
    ],
    'Utilities': [
      'kplc', 'token', 'power', 'water', 'internet', 'safaricom home', 
      'zuku', 'faiba', 'trash', 'garbage', 'rent'
    ],
    'Shopping': [
      'jumia', 'kilimall', 'clothing', 'fashion', 'shoes', 'boutique', 
      'market', 'store', 'shop'
    ],
    'Entertainment': [
      'netflix', 'spotify', 'cinema', 'movie', 'showmax', 'dstv', 'gotv', 
      'club', 'bar', 'liquor', 'wines', 'spirits'
    ],
    'Health': [
      'chemist', 'pharmacy', 'hospital', 'clinic', 'doctor', 'medical', 
      'health', 'agarwal', 'aarp', 'nhif'
    ],
    'Business': [
      'pochi', 'business', 'supplier', 'wholesale', 'hardware'
    ]
  };
  
  export const categorizeTransaction = (otherParty: string, message: string): string => {
    const lowerParty = otherParty.toLowerCase();
    const lowerMsg = message.toLowerCase();
  
    // Check local storage for custom rules first
    try {
        const rulesStr = localStorage.getItem('customCategoryRules');
        if (rulesStr) {
            const rules: Record<string, string[]> = JSON.parse(rulesStr);
            for (const [category, keywords] of Object.entries(rules)) {
                if (keywords.some(k => lowerParty.includes(k.toLowerCase()) || lowerMsg.includes(k.toLowerCase()))) {
                    return category;
                }
            }
        }
    } catch (e) { console.error("Error reading rules", e); }
  
    // Check Default Rules
    for (const [category, keywords] of Object.entries(DEFAULT_RULES)) {
      if (keywords.some(k => lowerParty.includes(k) || lowerMsg.includes(k))) {
        return category;
      }
    }
  
    return 'Uncategorized';
  };
