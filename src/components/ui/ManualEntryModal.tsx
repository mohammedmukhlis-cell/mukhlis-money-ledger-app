import { useState } from 'react';
import { X, Check } from 'lucide-react';
import type { TransactionData } from '../../utils/types';

interface ManualEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tx: TransactionData) => void;
}

export const ManualEntryModal = ({ isOpen, onClose, onSave }: ManualEntryModalProps) => {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food');
  const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (!amount || !description) return;

    const newTx: TransactionData = {
      transactionId: `MANUAL_${Date.now()}`,
      provider: 'CASH',
      type: type === 'EXPENSE' ? 'MANUAL_EXPENSE' : 'MANUAL_INCOME',
      amount: parseFloat(amount),
      otherParty: description,
      timestamp: new Date(),
      rawMessage: 'Manual Entry',
      category: category
    };

    onSave(newTx);
    onClose();
    // Reset form
    setAmount('');
    setDescription('');
    setCategory('Food');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl transform transition-all scale-100">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Transaction</h3>
          <button onClick={onClose} className="p-2 bg-gray-100 dark:bg-gray-700 rounded-full text-gray-500">
            <X size={20} />
          </button>
        </div>

        {/* Type Toggle */}
        <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-xl mb-6">
          <button
            onClick={() => setType('EXPENSE')}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
              type === 'EXPENSE' ? 'bg-white dark:bg-gray-600 text-red-500 shadow-sm' : 'text-gray-500'
            }`}
          >
            Expense
          </button>
          <button
            onClick={() => setType('INCOME')}
            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${
              type === 'INCOME' ? 'bg-white dark:bg-gray-600 text-green-500 shadow-sm' : 'text-gray-500'
            }`}
          >
            Income
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase ml-1">Amount</label>
            <input
              type="number"
              placeholder="0.00"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              className="w-full text-3xl font-black bg-transparent border-b-2 border-gray-200 dark:border-gray-700 py-2 focus:outline-none focus:border-blue-500 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase ml-1">Description</label>
            <input
              type="text"
              placeholder="What is this for?"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-gray-50 dark:bg-gray-900 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase ml-1">Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
              className="w-full bg-gray-50 dark:bg-gray-900 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white appearance-none"
            >
              <option>Food</option>
              <option>Transport</option>
              <option>Shopping</option>
              <option>Entertainment</option>
              <option>Bills</option>
              <option>Health</option>
              <option>Education</option>
              <option>Other</option>
            </select>
          </div>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!amount || !description}
          className="w-full mt-8 bg-blue-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <Check size={20} />
          Save Transaction
        </button>
      </div>
    </div>
  );
};
