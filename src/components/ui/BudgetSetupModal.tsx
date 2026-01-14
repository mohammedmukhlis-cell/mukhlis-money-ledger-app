import { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';

interface BudgetSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: () => void; // Trigger reload or update
}

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Entertainment', 'Bills', 'Family', 'Business', 'Other'];

export const BudgetSetupModal = ({ isOpen, onClose, onSave }: BudgetSetupModalProps) => {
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
      <div className="bg-white dark:bg-gray-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl h-[80vh] flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">Monthly Budgets</h3>
          <button onClick={onClose} className="p-2 bg-gray-100 dark:bg-gray-700 rounded-full text-gray-500">
            <X size={20} />
          </button>
        </div>

        <p className="text-sm text-gray-500 mb-6">Set your monthly spending limits.</p>

        <div className="space-y-4 overflow-y-auto flex-1 pr-2">
          {CATEGORIES.map(cat => (
            <div key={cat}>
              <label className="text-xs font-semibold text-gray-500 uppercase ml-1">{cat}</label>
              <div className="relative">
                 <span className="absolute left-3 top-2.5 text-gray-400 font-bold text-sm">KES</span>
                 <input
                    type="number"
                    placeholder="0"
                    value={budgets[cat] || ''}
                    onChange={e => handleChange(cat, e.target.value)}
                    className="w-full bg-gray-50 dark:bg-gray-900 rounded-xl pl-12 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:text-white font-bold"
                 />
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          className="w-full mt-4 bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-blue-700 flex items-center justify-center gap-2"
        >
          <Check size={20} />
          Save Budgets
        </button>
      </div>
    </div>
  );
};
