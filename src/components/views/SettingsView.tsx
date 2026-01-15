import { useState, useEffect, useMemo } from 'react';
import { Monitor, Moon, Sun, Download, Trash2, Plus, Search } from 'lucide-react';
import { useTheme } from '../../utils/ThemeContext';
import { db } from '../../utils/db';
import packageJson from '../../../package.json';
import { LiveUpdate } from '@capawesome/capacitor-live-update';
import { App as CapApp } from '@capacitor/app';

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
  
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [allLogs, setAllLogs] = useState<MinifiedLog[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [newKeyword, setNewKeyword] = useState('');
  const [newCategory, setNewCategory] = useState('Family');
  const [nativeInfo, setNativeInfo] = useState({ version: '', build: '', bundleId: '' });

  useEffect(() => {
    const savedRules = localStorage.getItem('categoryRules');
    if (savedRules) {
      setRules(JSON.parse(savedRules));
    }
    
    const logs = localStorage.getItem('debug_all_sms');
    if (logs) {
        try {
            setAllLogs(JSON.parse(logs));
        } catch (e) { console.error("Error loading logs", e); }
    }

    const getAppInfo = async () => {
        try {
            const info = await CapApp.getInfo();
            const bundle = await LiveUpdate.getCurrentBundle();
            setNativeInfo({ 
                version: info.version, 
                build: info.build,
                bundleId: bundle.bundleId || 'Base'
            });
        } catch (e) {
            console.error("Error getting app info", e);
        }
    };
    getAppInfo();
  }, []);

  const saveRules = (updated: CategoryRule[]) => {
    setRules(updated);
    localStorage.setItem('categoryRules', JSON.stringify(updated));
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

  const handleExport = async () => {
      try {
          const txns = await db.getAllTransactions();
          if (!txns || txns.length === 0) return alert('No transactions found to export.');

          const headers = ['Date', 'Type', 'Provider', 'Amount', 'Party', 'Category', 'ID'];
          const rows = txns.map((t: any) => [
              new Date(t.timestamp).toLocaleDateString(),
              t.type,
              t.provider,
              t.amount,
              `"${(t.otherParty || '').replaceAll('"', '""')}"`, // Escape quotes
              `"${(t.category || '').replaceAll('"', '""')}"`, // Escape quotes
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
          link.setAttribute('download', `the_watcher_export_${new Date().toISOString().split('T')[0]}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
      } catch (e) {
          console.error("Export failed", e);
          alert("Export failed: " + (e as any).message);
      }
  };

  return (
    <div className="p-4 pb-24 space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h2>

      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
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

      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Data & Backup</h3>
        <button 
            onClick={handleExport}
            className="w-full flex items-center justify-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-bold py-3 rounded-xl active:scale-95 transition"
        >
            <Download size={18} />
            Export to CSV
        </button>
        <div className="mt-4 text-xs text-gray-400 text-center">
            <p>Sync Engine Active</p>
        </div>
      </section>

      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">Custom Rules</h3>
        <div className="flex gap-2 mb-4">
            <input 
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="Keyword"
                className="flex-1 bg-gray-50 dark:bg-gray-700 border-none rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white"
            />
            <select 
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="bg-gray-50 dark:bg-gray-700 border-none rounded-lg px-2 py-2 text-sm text-gray-900 dark:text-white"
            >
                <option>Family</option>
                <option>Food</option>
                <option>Transport</option>
                <option>Shopping</option>
                <option>Bills</option>
                <option>Business</option>
            </select>
            <button onClick={addRule} className="p-2 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg">
                <Plus size={20} />
            </button>
        </div>
        
        <div className="space-y-2 max-h-40 overflow-y-auto">
            {rules.map((rule, i) => (
                <div key={i} className="flex justify-between items-center text-sm p-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                    <span className="text-gray-700 dark:text-gray-300">"{rule.keyword}" &rarr; <b>{rule.category}</b></span>
                    <button onClick={() => removeRule(i)} className="text-red-400 p-1"><Trash2 size={14}/></button>
                </div>
            ))}
        </div>
      </section>

      <section className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
         <h3 className="text-sm font-bold text-gray-500 uppercase mb-3">System Logs</h3>
         <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 text-gray-400" size={16} />
            <input 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search raw logs..."
                className="w-full bg-gray-50 dark:bg-gray-700 pl-9 pr-3 py-2 rounded-lg text-sm text-gray-900 dark:text-white"
            />
         </div>
         <div className="space-y-2 max-h-60 overflow-y-auto text-xs font-mono">
             {filteredLogs.map((log, i) => (
                 <div key={i} className="p-2 bg-gray-100 dark:bg-gray-900 rounded border border-gray-200 dark:border-gray-700 break-all text-gray-700 dark:text-gray-300">
                     <div className="flex justify-between text-gray-400 mb-1">
                         <span>{log.a}</span>
                         <span>{new Date(log.d).toLocaleDateString()}</span>
                     </div>
                     <p>{log.b}</p>
                 </div>
             ))}
         </div>
      </section>

      <div className="text-center space-y-1 pt-6 pb-4">
          <div className="text-[10px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-[0.2em]">
              The Watcher v{packageJson.version}
          </div>
          <div className="flex items-center justify-center gap-3 text-[9px] text-gray-300 dark:text-gray-600 font-medium">
              <span>Native: {nativeInfo.version} ({nativeInfo.build})</span>
              <span className="w-1 h-1 bg-gray-200 dark:bg-gray-700 rounded-full" />
              <span>Bundle: {nativeInfo.bundleId.slice(0, 8)}</span>
          </div>
      </div>
    </div>
  );
};
