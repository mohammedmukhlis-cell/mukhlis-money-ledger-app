import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ChevronDown,
  Download,
  ExternalLink,
  Fingerprint,
  FolderUp,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLedger } from '../../context/useLedger';
import { LEDGER_CATEGORIES } from '../../utils/categorizer';
import { db, generateCsv } from '../../utils/db';
import { AppUpdater, BiometricLock, ShareExport } from '../../utils/nativeBridge';
import { useTheme } from '../../utils/useTheme';
import { ConfirmModal } from '../ui/ConfirmModal';
import { PassphraseModal } from '../ui/PassphraseModal';

interface SettingsViewProps {
  onOpenGuide: () => void;
  onOpenUpdateModal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onOpenGuide,
  onOpenUpdateModal,
}) => {
  const { theme, setTheme } = useTheme();
  const {
    transactions,
    syncing,
    sims,
    categoryRules,
    preferences,
    syncNow,
    saveCategoryRules,
    recategorizeAll,
    updatePreferences,
    reloadFromDb,
    clearAllData,
    checkForUpdatesManually,
  } = useLedger();

  const [newKeyword, setNewKeyword] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Utilities');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [passphraseMode, setPassphraseMode] = useState<'export' | 'import' | null>(null);
  const [pendingBackupRaw, setPendingBackupRaw] = useState<string | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void AppUpdater.getAppVersion().then((v) => setAppVersion(v.versionName));
  }, []);

  const handleToggleBiometric = async () => {
    if (!preferences.biometricLock) {
      const avail = await BiometricLock.isAvailable();
      if (!avail.available) {
        toast.error('Please set up a phone PIN or fingerprint in Android Settings first');
        return;
      }
      const auth = await BiometricLock.authenticate({
        title: 'Turn on App Lock',
        subtitle: 'Confirm your fingerprint or device PIN',
      });
      if (!auth.authenticated) return;
    }
    await updatePreferences({ biometricLock: !preferences.biometricLock });
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newKeyword.trim().toLowerCase();
    if (!clean) return;
    if (categoryRules.some((r) => r.keyword.toLowerCase() === clean)) {
      toast.info(`You already have a rule for "${clean}"`);
      return;
    }
    await saveCategoryRules([...categoryRules, { id: `${Date.now()}`, keyword: clean, category: newCategory }]);
    setNewKeyword('');
    toast.success(`Added rule: ${clean} → ${newCategory}`);
  };

  const handleRemoveRule = async (id: string) => {
    await saveCategoryRules(categoryRules.filter((r) => r.id !== id));
  };

  const handleRecategorize = async () => {
    const count = await recategorizeAll();
    toast.success(`Updated ${count} past transactions`);
  };

  const handleExportCsv = async () => {
    const csv = generateCsv(transactions);
    const stamp = new Date().toISOString().slice(0, 10);
    await ShareExport.shareFile({
      filename: `the-watcher-transactions-${stamp}.csv`,
      content: csv,
      mimeType: 'text/csv',
      title: 'Export Transactions Spreadsheet',
    });
    toast.success('Spreadsheet ready to save or share');
  };

  const handleBackupSubmit = async (passphrase: string) => {
    const mode = passphraseMode;
    setPassphraseMode(null);
    if (mode === 'export') {
      try {
        const encrypted = await db.exportEncryptedBackup(passphrase);
        const stamp = new Date().toISOString().slice(0, 10);
        await ShareExport.shareFile({
          filename: `the-watcher-backup-${stamp}.twbackup`,
          content: encrypted,
          mimeType: 'application/json',
          title: 'Save Backup File',
        });
        toast.success('Backup created safely');
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : 'Backup failed');
      }
    } else if (mode === 'import' && pendingBackupRaw) {
      try {
        const res = await db.importEncryptedBackup(pendingBackupRaw, passphrase);
        setPendingBackupRaw(null);
        await reloadFromDb();
        toast.success(`Restored ${res.transactions} transactions`);
      } catch (e: unknown) {
        setPendingBackupRaw(null);
        toast.error(e instanceof Error ? e.message : 'Could not restore backup');
      }
    }
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setPendingBackupRaw(text);
    setPassphraseMode('import');
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const info = await checkForUpdatesManually();
      if (info?.updateAvailable) {
        onOpenUpdateModal();
      } else {
        toast.info(`You're on the latest version (v${info?.currentVersion || appVersion})`);
      }
    } catch (e: unknown) {
      toast.error(`Couldn't check for updates: ${e instanceof Error ? e.message : 'No connection'}`);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const rowToggle = (
    title: string,
    subtitle: string,
    checked: boolean,
    onToggle: () => void,
    Icon: typeof Shield,
  ) => (
    <label className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
          <Icon size={15} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900 dark:text-white">{title}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">{subtitle}</p>
        </div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="w-4 h-4 accent-emerald-600 shrink-0"
      />
    </label>
  );

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-28 space-y-4 animate-view">
      <header className="pt-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Privacy, syncing, backups & app updates
        </p>
      </header>

      {/* Quick Tour */}
      <button
        type="button"
        onClick={onOpenGuide}
        className="w-full glass-card px-4 py-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BookOpen size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              How to Use The Watcher
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Quick 5-step guide to everything in the app
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
          Open
        </span>
      </button>

      {/* Privacy & Lock */}
      <section className="glass-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/[0.08]">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Privacy & Lock
          </h2>
        </div>
        <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
          {rowToggle(
            'Fingerprint or PIN Lock',
            'Ask for your fingerprint or screen lock before opening the app',
            preferences.biometricLock,
            () => void handleToggleBiometric(),
            Fingerprint,
          )}
          {rowToggle(
            'Block Screenshots',
            'Hide your balances from screenshots and the recent apps preview',
            preferences.secureScreen,
            () => void updatePreferences({ secureScreen: !preferences.secureScreen }),
            Shield,
          )}
        </div>
      </section>

      {/* Message Sync */}
      <section className="glass-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Message Sync
          </h2>
          {sims.length > 0 && (
            <span className="text-[11px] text-slate-500">
              {sims.map((s) => s.carrier).join(' · ')}
            </span>
          )}
        </div>
        <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
          {rowToggle(
            'Read Payment App Alerts',
            'Also catch notifications from Google Pay, PayPal & banking apps automatically',
            preferences.notificationsEnabled,
            () =>
              void updatePreferences({ notificationsEnabled: !preferences.notificationsEnabled }),
            Bell,
          )}
          <div className="p-4">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void syncNow(false)}
              className="w-full py-2.5 px-3 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Checking your messages...' : 'Sync New Messages Now'}
            </button>
          </div>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="glass-card p-4 space-y-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Backup & Restore
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Save a password-protected copy of your records before changing phones.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".twbackup,.json,application/json"
          className="hidden"
          onChange={(e) => void handleFilePicked(e)}
        />

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => setPassphraseMode('export')}
            className="py-2.5 px-3 rounded-2xl glass-subcard text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5"
          >
            <Upload size={14} />
            Save Backup
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3 rounded-2xl glass-subcard text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5"
          >
            <FolderUp size={14} />
            Restore Backup
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="glass-card p-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Theme</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: 'Light', Icon: Sun },
              { id: 'dark', label: 'Dark', Icon: Moon },
              { id: 'system', label: 'Auto', Icon: Monitor },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              className={`py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                theme === id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                  : 'glass-subcard text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* App Updates */}
      <section className="glass-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">App Updates</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Installed version: v{appVersion} · Checks automatically on launch
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdate()}
            className="flex-1 py-2.5 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw size={13} className={checkingUpdate ? 'animate-spin' : ''} />
            {checkingUpdate ? 'Checking...' : 'Check for Updates'}
          </button>
          <a
            href={`https://github.com/${preferences.githubRepo}/releases`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 rounded-2xl glass-subcard text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
          >
            All Versions <ExternalLink size={12} />
          </a>
        </div>
      </section>

      {/* Collapsible Advanced Options */}
      <section className="glass-card overflow-hidden">
        <button
          type="button"
          onClick={() => setAdvancedOpen((prev) => !prev)}
          className="w-full px-4 py-3.5 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal size={15} className="text-slate-500" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Advanced Options
              </p>
              <p className="text-xs text-slate-500">
                Custom rules, full inbox re-scan, CSV & reset
              </p>
            </div>
          </div>
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {advancedOpen && (
          <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 dark:border-white/[0.08] space-y-4">
            {/* Custom Category Rules */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                    Auto-Category Rules
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tip: You can also create these in 1 tap from any transaction
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRecategorize()}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                >
                  Re-apply all
                </button>
              </div>

              <form onSubmit={handleAddRule} className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder="Word to match (e.g. zuku)"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-slate-100/80 dark:bg-white/[0.05] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white outline-none"
                >
                  {LEDGER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950"
                  aria-label="Add rule"
                >
                  <Plus size={15} />
                </button>
              </form>

              {categoryRules.length > 0 && (
                <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
                  {categoryRules.map((rule) => (
                    <div key={rule.id} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-medium text-slate-900 dark:text-white">
                          {rule.keyword}
                        </span>
                        <span className="text-slate-400 mx-1.5">→</span>
                        <span className="text-slate-600 dark:text-slate-300">{rule.category}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveRule(rule.id)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                        aria-label="Delete rule"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.06]">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void syncNow(true)}
                className="py-2.5 px-3 rounded-xl glass-subcard text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5"
              >
                <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
                Re-scan Full SMS
              </button>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                className="py-2.5 px-3 rounded-xl glass-subcard text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5"
              >
                <Download size={13} />
                Export CSV
              </button>
            </div>

            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5"
            >
              <Trash2 size={14} />
              Erase All Local Data
            </button>
          </div>
        )}
      </section>

      <PassphraseModal
        open={passphraseMode !== null}
        mode={passphraseMode || 'export'}
        onSubmit={(pw) => void handleBackupSubmit(pw)}
        onCancel={() => {
          setPassphraseMode(null);
          setPendingBackupRaw(null);
        }}
      />

      <ConfirmModal
        open={confirmClearOpen}
        title="Erase All Local Data?"
        description="This deletes all saved transactions, custom rules, and budgets from your phone. Save a backup first if you want to keep a copy."
        confirmLabel="Erase Everything"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          setConfirmClearOpen(false);
          await clearAllData();
        }}
      />
    </div>
  );
};
