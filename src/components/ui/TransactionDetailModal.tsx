import { useState, useEffect } from 'react';
import { X, Trash2, Save, MessageSquare, Tag, Calendar, Hash, Building } from 'lucide-react';
import type { TransactionData } from '../../utils/types';

interface TransactionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: TransactionData | null;
  onUpdate: (tx: TransactionData) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const TransactionDetailModal = ({ isOpen, onClose, transaction, onUpdate, onDelete }: TransactionDetailModalProps) => {
  const [category, setCategory] = useState('');

  useEffect(() => {
    if (transaction) {
      setCategory(transaction.category || 'Uncategorized');
    }
  }, [transaction]);

  if (!isOpen || !transaction) return null;

  const handleSave = async () => {
    const updated = { ...transaction, category };
    await onUpdate(updated);
    onClose();
  };

  const handleDelete = async () => {
    if (confirm('Are you sure you want to delete this transaction?')) {
        await onDelete(transaction.transactionId);
        onClose();
    }
  };

  const categories = [
      'Uncategorized', 'Food', 'Transport', 'Shopping', 'Entertainment', 
      'Bills', 'Health', 'Education', 'Business', 'Family', 'Rent', 'Utilities'
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-gray-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Transaction Details</h3>
            <button onClick={onClose} className="p-2 bg-gray-100 dark:bg-gray-700 rounded-full text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-600 transition">
                <X size={20} />
            </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6">
            
            {/* Amount & Type */}
            <div className="text-center">
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold mb-2 ${
                    ['RECEIVED', 'MANUAL_INCOME'].includes(transaction.type) 
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' 
                    : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                }`}>
                    {transaction.type.replace('_', ' ')}
                </span>
                <h2 className={`text-4xl font-black ${
                    ['RECEIVED', 'MANUAL_INCOME'].includes(transaction.type) 
                    ? 'text-green-600 dark:text-green-400' 
                    : 'text-gray-900 dark:text-white'
                }`}>
                    {transaction.amount.toLocaleString()}
                </h2>
                <p className="text-gray-500 text-sm mt-1">{transaction.otherParty}</p>
            </div>

            {/* Info Grid */}
            <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl">
                    <div className="flex items-center gap-2 text-gray-400 mb-1">
                        <Calendar size={14} />
                        <span className="text-xs font-medium uppercase">Date</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {transaction.timestamp.toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500">
                        {transaction.timestamp.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl">
                    <div className="flex items-center gap-2 text-gray-400 mb-1">
                        <Building size={14} />
                        <span className="text-xs font-medium uppercase">Provider</span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                        {transaction.provider}
                    </p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl col-span-2">
                    <div className="flex items-center gap-2 text-gray-400 mb-1">
                        <Hash size={14} />
                        <span className="text-xs font-medium uppercase">Transaction ID</span>
                    </div>
                    <p className="text-sm font-mono font-semibold text-gray-900 dark:text-white">
                        {transaction.transactionId}
                    </p>
                </div>
            </div>

            {/* Category Edit */}
            <div>
                <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                    <Tag size={16} /> Category
                </label>
                <select 
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                >
                    {categories.map(c => (
                        <option key={c} value={c}>{c}</option>
                    ))}
                </select>
            </div>

            {/* Raw Message */}
            <div>
                <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                    <MessageSquare size={16} /> Raw Message
                </label>
                <div className="bg-gray-100 dark:bg-gray-900 p-3 rounded-xl text-xs font-mono text-gray-600 dark:text-gray-400 break-words max-h-32 overflow-y-auto border border-gray-200 dark:border-gray-700">
                    {transaction.rawMessage || "No raw message available."}
                </div>
            </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex gap-3 bg-gray-50 dark:bg-gray-800/50">
            <button 
                onClick={handleDelete}
                className="flex-1 flex items-center justify-center gap-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold py-3 rounded-xl hover:bg-red-200 transition"
            >
                <Trash2 size={18} /> Delete
            </button>
            <button 
                onClick={handleSave}
                className="flex-[2] flex items-center justify-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold py-3 rounded-xl hover:scale-[1.02] active:scale-95 transition"
            >
                <Save size={18} /> Save Changes
            </button>
        </div>

      </div>
    </div>
  );
};
