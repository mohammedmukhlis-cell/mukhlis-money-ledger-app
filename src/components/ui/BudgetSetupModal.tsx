import { useState, useEffect } from 'react';
import { X, Check, Sparkles } from 'lucide-react'; // Added Sparkles
import { calculateDynamicBudgets } from '../../utils/analytics'; // Added Import
import type { TransactionData } from '../../utils/types'; // Added Import

interface BudgetSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void;
  transactions: TransactionData[]; // Added transactions prop
}

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Health', 'Education', 'Family', 'Business', 'Uncategorized'];

export const BudgetSetupModal = ({ isOpen, onClose, onSave, transactions }: BudgetSetupModalProps) => {
  const [budgets, setBudgets] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      const saved = localStorage.getItem('monthly_budgets');
      if (saved) {
        setBudgets(JSON.parse(saved));
      } else {
        setBudgets({});
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAutoSuggest = () => {
    const suggestions = calculateDynamicBudgets(transactions);
    const newBudgets: Record<string, string> = { ...budgets };
    
    suggestions.forEach(s => {
        newBudgets[s.category] = s.suggestedLimit.toString();
    });
    
    setBudgets(newBudgets);
  };

  const handleChange = (category: string, value: string) => {
    setBudgets(prev => ({ ...prev, [category]: value }));
  };

  const handleSave = () => {
    // Clean up empty values
    const cleaned: Record<string, string> = {};
    Object.entries(budgets).forEach(([k, v]) => {
      if (v) cleaned[k] = v;
    });
    
    localStorage.setItem('monthly_budgets', JSON.stringify(cleaned));
    onSave();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl shadow-2xl max-h-[85vh] flex flex-col overflow-hidden">
        {/* Sticky Header */}
        <div className="p-6 pb-2 bg-white dark:bg-gray-800 z-10 border-b border-gray-100 dark:border-gray-700">
            <div className="flex justify-between items-center mb-2">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">Monthly Budgets</h3>
            <button onClick={onClose} className="p-2 bg-gray-100 dark:bg-gray-700 rounded-full text-gray-500">
                <X size={20} />
            </button>
            </div>

            <button 
                onClick={handleAutoSuggest}
                className="flex items-center justify-center gap-2 w-full py-2 mb-2 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold border border-blue-100 dark:border-blue-800 transition active:scale-95"
            >
                <Sparkles size={14} />
                Auto-Suggest from Trends
            </button>
            <p className="text-[10px] text-gray-400 text-center">Set limits to track your spending velocity.</p>
        </div>

        {/* Scrollable Content */}
        <div className="space-y-3 overflow-y-auto flex-1 p-6 scrollbar-thin">
          {CATEGORIES.map(cat => (
            <div key={cat} className="flex items-center justify-between gap-3 bg-gray-50 dark:bg-gray-900/50 p-3 rounded-2xl border border-transparent focus-within:border-blue-500 transition">
              <div className="flex flex-col">
                  <span className="text-sm font-bold text-gray-700 dark:text-gray-300">{cat}</span>
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider">Limit</span>
              </div>
              <div className="relative flex-1 max-w-[140px]">
                 <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-bold text-xs">KES</span>
                 <input
                    type="number"
                    placeholder="—"
                    value={budgets[cat] || ''}
                    onChange={e => handleChange(cat, e.target.value)}
                    className="w-full bg-white dark:bg-gray-800 rounded-xl pl-10 pr-3 py-2 text-right text-sm focus:outline-none font-bold dark:text-white shadow-sm"
                 />
              </div>
            </div>
          ))}
        </div>

        {/* Sticky Footer */}
        <div className="p-6 pt-2 bg-white dark:bg-gray-800 z-10 border-t border-gray-100 dark:border-gray-700">
            <button
            onClick={handleSave}
            className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-blue-700 flex items-center justify-center gap-2 active:scale-95 transition"
            >
            <Check size={20} />
            Save Budgets
            </button>
        </div>
      </div>
    </div>
  );
};
