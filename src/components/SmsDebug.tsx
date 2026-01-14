import React, { useState } from 'react';
import { SmsParser } from '../utils/smsParser';
import type { TransactionData } from '../utils/types';

interface SmsDebugProps {
  onTransactionParsed: (data: TransactionData) => void;
}

export const SmsDebug: React.FC<SmsDebugProps> = ({ onTransactionParsed }) => {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleParse = () => {
    setError(null);
    // Try M-Pesa first, then Airtel if needed (or we could add a dropdown)
    // For now, we pass 'MPESA' as default, but logic checks regex anyway
    let result = SmsParser.parse(text, 'MPESA');
    
    // If MPESA fails, try detecting Airtel manually or just relying on internal parser logic
    if (!result.success && text.includes('Txn Id')) {
        result = SmsParser.parse(text, 'AIRTEL');
    }

    if (result.success && result.data) {
      onTransactionParsed(result.data);
      setText(''); // Clear input on success
    } else {
      setError(result.error || 'Unknown error');
    }
  };

  return (
    <div className="p-4 bg-white rounded-lg shadow-md mb-6">
      <h3 className="text-lg font-bold mb-2 text-gray-800">Manual SMS Debugger</h3>
      <p className="text-sm text-gray-500 mb-2">Paste a transaction message here to test parsing.</p>
      
      <textarea
        className="w-full p-2 border border-gray-300 rounded mb-2 h-24 text-sm"
        placeholder="e.g., SE65T8GHT1 Confirmed. Ksh100.00 sent to..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      
      {error && (
        <div className="text-red-500 text-sm mb-2">
          Error: {error}
        </div>
      )}

      <button
        onClick={handleParse}
        className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 transition w-full"
      >
        Parse Transaction
      </button>
    </div>
  );
};
