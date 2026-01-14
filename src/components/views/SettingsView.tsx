import { useState, useEffect, useMemo } from 'react';
import { useSecurity } from '../../utils/SecurityContext';
import { Monitor, Moon, Sun, Download, Trash2, Plus, Search, Fingerprint } from 'lucide-react';
import { useTheme } from '../../utils/ThemeContext';
// import packageJson from '../../../package.json'; // Commented out to avoid path issues for now

interface CategoryRule {
  keyword: string;
  category: string;
}

interface MinifiedLog {
    a: string; // address
    b: string; // body
    d: number; // date
}

export const SettingsView = () => {
  const { theme, setTheme } = useTheme();
  const { isEnabled, isBiometricAvailable, enableBiometric, disableBiometric } = useSecurity();
  
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [allLogs, setAllLogs] = useState<MinifiedLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [newKeyword, setNewKeyword] = useState('');
  const [newCategory, setNewCategory] = useState('Family');

  const fetchCount = localStorage.getItem('debug_fetch_count') || '0';
  const readError = localStorage.getItem('debug_error');

  useEffect(() => {
    const savedRules = localStorage.getItem('categoryRules');
    if (savedRules) {
      setRules(JSON.parse(savedRules));
    }
    
    // Load ALL logs
    const logs = localStorage.getItem('debug_all_sms');
    if (logs) {
        try {
            setAllLogs(JSON.parse(logs));
        } catch (e) { console.error("Error loading logs", e); }
    }
  }, []);

  const toggleBiometric = async () => {
      if (isEnabled) {
          disableBiometric();
      } else {
          const success = await enableBiometric();
          if (!success) alert("Authentication failed");
      }
  };

  const saveRules = (updated: CategoryRule[]) => {
    setRules(updated);
    localStorage.setItem('categoryRules', JSON.stringify(updated));
    // window.location.reload(); // Removed force reload
  };

  const addRule = () => {
    if (!newKeyword) return;
    const updated = [...rules, { keyword: newKeyword, category: newCategory }];
    saveRules(updated);
    setNewKeyword('');
  };

  const removeRule = (index: number) => {
    const updated = rules.filter((_, i) => i !== index);
    saveRules(updated);
  };
  
  const filteredLogs = useMemo(() => {
      if (!searchQuery) return [];
      const lowerQ = searchQuery.toLowerCase();
      return allLogs.filter(l => 
          (l.a || '').toLowerCase().includes(lowerQ) || 
          (l.b || '').toLowerCase().includes(lowerQ)
      ).slice(0, 20);
  }, [allLogs, searchQuery]);

  const handleExport = () => {
      try {
          const saved = localStorage.getItem('transactions');
          if (!saved) return alert('No data to export');
          
          const txns = JSON.parse(saved);
          if (!txns.length) return alert('No transactions found');

          // CSV Header
          const headers = ['Date', 'Type', 'Provider', 'Amount', 'Party', 'Category', 'ID'];
          const rows = txns.map((t: any) => [
              new Date(t.timestamp).toLocaleDateString(),
              t.type,
              t.provider,
              t.amount,
              `"${(t.otherParty || '').replaceAll('"', '""')}"`, // Escape quotes
              `"${(t.category || '').replaceAll('"', '""')}"`,
              t.transactionId
          ]);

          const csvContent = [
              headers.join(','), 
              ...rows.map((r: any[]) => r.join(','))
          ].join('\n');

          const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.setAttribute('download', `pesaflow_export_${new Date().toISOString().split('T')[0]}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
      } catch (e) {
          console.error("Export failed", e);
          alert("Export failed");
      }
  };

  return (
    <div className="p-4 pb-24 space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h2>

      {/* Theme Section */}
      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Appearance</h3>
        <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-xl">
          {(['light', 'dark', 'system'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTheme(t)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-all ${theme === t 
                  ? 'bg-white dark:bg-gray-600 shadow-sm text-gray-900 dark:text-white' 
                  : 'text-gray-500 dark:text-gray-400'
              }`}
            >
              {t === 'light' && <Sun size={16} />}
              {t === 'dark' && <Moon size={16} />}
              {t === 'system' && <Monitor size={16} />}
              <span className="capitalize">{t}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Security Section */}
      {isBiometricAvailable && (
        <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm flex justify-between items-center">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-lg">
                    <Fingerprint size={20} />
                </div>
                <div>
                    <h3 className="font-bold text-gray-900 dark:text-white">App Lock</h3>
                    <p className="text-xs text-gray-500">Require biometrics to open</p>
                </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={isEnabled} onChange={toggleBiometric} className="sr-only peer" />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
        </section>
      )}

      {/* Data Section */}
      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Data & Backup</h3>
        <button 
            onClick={handleExport}
            className="w-full flex items-center justify-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold py-3 rounded-xl active:scale-95 transition"
        >
            <Download size={18} />
            Export to CSV
        </button>
        <div className="mt-4 text-xs text-gray-400 text-center">
            <p>Last Fetch: {fetchCount} messages</p>
            {readError && <p className="text-red-400 mt-1">Error: {readError}</p>}
        </div>
      </section>

      {/* Categorization Rules */}
      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Custom Rules</h3>
        <div className="flex gap-2 mb-4">
            <input 
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="Keyword (e.g. 'Coffee')"
                className="flex-1 bg-gray-50 dark:bg-gray-700 border-none rounded-lg px-3 py-2 text-sm"
            />
            <select 
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="bg-gray-50 dark:bg-gray-700 border-none rounded-lg px-2 py-2 text-sm"
            >
                <option>Family</option>
                <option>Food</option>
                <option>Transport</option>
                <option>Shopping</option>
                <option>Bills</option>
                <option>Business</option>
            </select>
            <button onClick={addRule} className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                <Plus size={20} />
            </button>
        </div>
        
        <div className="space-y-2 max-h-40 overflow-y-auto">
            {rules.map((rule, i) => (
                <div key={i} className="flex justify-between items-center text-sm p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <span>"{rule.keyword}" &rarr; <b>{rule.category}</b></span>
                    <button onClick={() => removeRule(i)} className="text-red-400 p-1"><Trash2 size={14}/></button>
                </div>
            ))}
            {rules.length === 0 && <p className="text-center text-gray-400 text-xs">No custom rules added.</p>}
        </div>
      </section>

      {/* Debug Tools (Logs) */}
      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm">
         <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">SMS Debugger</h3>
         <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
            <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search raw logs..."
                className="w-full bg-gray-50 dark:bg-gray-700 pl-9 pr-3 py-2 rounded-lg text-sm"
            />
         </div>
         <div className="space-y-2 max-h-60 overflow-y-auto text-xs font-mono">
             {filteredLogs.map((log, i) => (
                 <div key={i} className="p-2 bg-gray-100 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700 break-all">
                     <div className="flex justify-between text-gray-400 mb-1">
                         <span>{log.a}</span>
                         <span>{new Date(log.d).toLocaleDateString()}</span>
                     </div>
                     <p className="text-gray-700 dark:text-gray-300">{log.b}</p>
                 </div>
             ))}
             {filteredLogs.length === 0 && <p className="text-center text-gray-400 py-4">No matching logs</p>}
         </div>
      </section>

      <div className="text-center text-xs text-gray-300 dark:text-gray-600 pt-4">
          v{/* packageJson.version */} 0.1.0
      </div>
    </div>
  );
};
