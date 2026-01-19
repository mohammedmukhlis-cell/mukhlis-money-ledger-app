import { useState, useEffect } from 'react';
import { X, Trash2, Save, MessageSquare, Tag, Calendar, Hash, Building, Edit3, Undo2 } from 'lucide-react';
import type { TransactionData } from '../../utils/types';

interface TransactionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: TransactionData | null;
  onUpdate: (tx: TransactionData) => Promise<void>;
  onRename: (id: string, name: string) => Promise<void>;
  onToggleDelete: (id: string, isDeleted: boolean) => Promise<void>;
}

export const TransactionDetailModal = ({ isOpen, onClose, transaction, onUpdate, onRename, onToggleDelete }: TransactionDetailModalProps) => {
  const [category, setCategory] = useState('');
  const [customName, setCustomName] = useState('');

  useEffect(() => {
    if (transaction) {
      setCategory(transaction.category || 'Uncategorized');
      setCustomName(transaction.userLabel || '');
    }
  }, [transaction]);

  if (!isOpen || !transaction) return null;

  const handleSave = async () => {
    const updated = { ...transaction, category };
    await onUpdate(updated);
    if (customName !== transaction.userLabel) {
        await onRename(transaction.transactionId, customName);
    }
    onClose();
  };

  const handleDelete = async () => {
      // Soft Delete
      await onToggleDelete(transaction.transactionId, true);
      onClose();
  };
  
  const handleRestore = async () => {
      await onToggleDelete(transaction.transactionId, false);
      onClose();
  };

  const categories = [
      'Uncategorized', 'Food', 'Transport', 'Shopping', 'Entertainment', 
      'Bills', 'Health', 'Education', 'Business', 'Family', 'Rent', 'Utilities', 
      'Income', 'Transfer', 'Withdrawal', 'Airtime'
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
            
            {/* Deleted Badge */}
            {transaction.isDeleted && (
                <div className="bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-center py-2 rounded-xl font-bold text-sm">
                    This transaction is deleted
                </div>
            )}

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
                <div className="flex items-center justify-center gap-2 mt-2">
                    {customName ? (
                        <div className="flex flex-col">
                            <span className="font-bold text-lg text-gray-900 dark:text-white">{customName}</span>
                            <span className="text-xs text-gray-400">{transaction.otherParty}</span>
                        </div>
                    ) : (
                        <p className="text-gray-500 font-medium">{transaction.otherParty}</p>
                    )}
                </div>
            </div>

            {/* Rename Input */}
            <div className="bg-gray-50 dark:bg-gray-700/30 p-4 rounded-xl">
                 <label className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">
                    <Edit3 size={16} /> Rename Transaction
                </label>
                <input 
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="E.g. Lunch at Java"
                    className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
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
                    <p className="text-sm font-mono font-semibold text-gray-900 dark:text-white break-all">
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
                    {transaction.originalBody || transaction.rawMessage || "No raw message available."}
                </div>
            </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 dark:border-gray-700 flex gap-3 bg-gray-50 dark:bg-gray-800/50">
            {transaction.isDeleted ? (
                 <button 
                 onClick={handleRestore}
                 className="flex-1 flex items-center justify-center gap-2 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 font-bold py-3 rounded-xl hover:bg-green-200 transition"
             >
                 <Undo2 size={18} /> Restore
             </button>
            ) : (
                <button 
                    onClick={handleDelete}
                    className="flex-1 flex items-center justify-center gap-2 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold py-3 rounded-xl hover:bg-red-200 transition"
                >
                    <Trash2 size={18} /> Delete
                </button>
            )}
            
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