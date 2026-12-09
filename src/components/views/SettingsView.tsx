import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Download,
  ExternalLink,
  Fingerprint,
  FolderUp,
  Monitor,
  Moon,
  Plus,
  RefreshCw,
  Shield,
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
import type { UpdateInfo } from '../../utils/types';
import { ConfirmModal } from '../ui/ConfirmModal';
import { PassphraseModal } from '../ui/PassphraseModal';

export const SettingsView: React.FC<{ onOpenGuide: () => void }> = ({ onOpenGuide }) => {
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
  } = useLedger();

  const [newKeyword, setNewKeyword] = useState('');
  const [newCategory, setNewCategory] = useState<string>('Utilities');
  const [appVersion, setAppVersion] = useState('1.0.0');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [repoInput, setRepoInput] = useState(preferences.githubRepo);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [passphraseMode, setPassphraseMode] = useState<'export' | 'import' | null>(null);
  const [pendingBackupRaw, setPendingBackupRaw] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRepoInput(preferences.githubRepo);
  }, [preferences.githubRepo]);

  useEffect(() => {
    void AppUpdater.getAppVersion()
      .then((v) => setAppVersion(v.versionName))
      .catch(() => undefined);
  }, []);

  const handleToggleBiometric = async () => {
    if (!preferences.biometricLock) {
      const avail = await BiometricLock.isAvailable();
      if (!avail.available) {
        toast.error('Set up fingerprint or screen lock in Android Settings first');
        return;
      }
      const auth = await BiometricLock.authenticate({
        title: 'Enable Biometric Lock',
        subtitle: 'Verify identity to protect your ledger',
      });
      if (!auth.authenticated) return;
    }
    await updatePreferences({ biometricLock: !preferences.biometricLock });
    toast.success(!preferences.biometricLock ? 'App lock enabled' : 'App lock disabled');
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newKeyword.trim();
    if (!clean) return;
    const updated = [
      ...categoryRules,
      { id: `rule_${Date.now()}`, keyword: clean, category: newCategory },
    ];
    await saveCategoryRules(updated);
    setNewKeyword('');
    toast.success(`Added rule: "${clean}" → ${newCategory}`);
  };

  const handleRemoveRule = async (id: string) => {
    await saveCategoryRules(categoryRules.filter((r) => r.id !== id));
  };

  const handleRecategorize = async () => {
    const count = await recategorizeAll();
    toast.success(
      count > 0 ? `Updated categories on ${count} transaction${count === 1 ? '' : 's'}` : 'All transactions already match current rules',
    );
  };

  const handleExportCsv = async () => {
    if (transactions.length === 0) {
      toast.info('No transactions to export');
      return;
    }
    try {
      const csv = generateCsv(transactions);
      const stamp = new Date().toISOString().slice(0, 10);
      await ShareExport.shareFile({
        filename: `the-watcher-ledger-${stamp}.csv`,
        content: csv,
        mimeType: 'text/csv',
        title: 'Export Ledger CSV',
      });
      toast.success('CSV ready');
    } catch (e: unknown) {
      toast.error(`CSV export failed: ${e instanceof Error ? e.message : String(e)}`);
    }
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
          title: 'Save Encrypted Ledger Backup',
        });
        toast.success('Encrypted backup created');
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : 'Backup failed');
      }
    } else if (mode === 'import' && pendingBackupRaw) {
      try {
        const res = await db.importEncryptedBackup(pendingBackupRaw, passphrase);
        setPendingBackupRaw(null);
        await reloadFromDb();
        toast.success(`Restored ${res.transactions} transactions & ${res.rules} rules`);
      } catch (e: unknown) {
        setPendingBackupRaw(null);
        toast.error(e instanceof Error ? e.message : 'Restore failed');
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
      const cleanRepo = repoInput.trim() || preferences.githubRepo;
      if (cleanRepo !== preferences.githubRepo) {
        await updatePreferences({ githubRepo: cleanRepo });
      }
      const info = await AppUpdater.checkForUpdate({ repo: cleanRepo });
      setUpdateInfo(info);
      if (info.updateAvailable) {
        toast.success(`Update available: v${info.latestVersion}`);
      } else {
        toast.info(`You are on the latest version (v${info.currentVersion})`);
      }
    } catch (e: unknown) {
      toast.error(`Update check failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleInstallUpdate = async () => {
    if (!updateInfo?.downloadUrl) return;
    setInstallingUpdate(true);
    try {
      const res = await AppUpdater.downloadAndInstall({
        url: updateInfo.downloadUrl,
        expectedSha256: updateInfo.expectedSha256,
        filename: updateInfo.assetName || `the-watcher-v${updateInfo.latestVersion}.apk`,
      });
      if (res.status === 'permission_required') {
        toast.info('Allow "Install unknown apps" in Android Settings, then tap Install again');
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Update install failed');
    } finally {
      setInstallingUpdate(false);
    }
  };

  const rowToggle = (
    title: string,
    subtitle: string,
    checked: boolean,
    onToggle: () => void,
    Icon: typeof Shield,
  ) => (
    <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
      <div className="flex items-start gap-3 min-w-0">
        <Icon size={16} className="text-zinc-500 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
          <p className="text-xs text-zinc-500 leading-snug mt-0.5">{subtitle}</p>
        </div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        className="w-4 h-4 accent-zinc-900 dark:accent-zinc-100 shrink-0"
      />
    </label>
  );

  return (
    <div className="max-w-lg mx-auto px-4 pt-safe pb-28 space-y-5">
      <header className="pt-4">
        <h1 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Settings
        </h1>
        <p className="text-xs text-zinc-500">Privacy, sync sources, rules & open-source updates</p>
      </header>

      {/* Quick Tutorial */}
      <button
        type="button"
        onClick={onOpenGuide}
        className="w-full fintech-card px-4 py-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
      >
        <div className="flex items-center gap-3 min-w-0">
          <BookOpen size={17} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              App Guide & Tutorial
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">
              5-step walkthrough of sync, cashflow, budgets & backups
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-zinc-500 shrink-0">Open</span>
      </button>

      {/* Security & Privacy */}
      <section className="fintech-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#E4E4E0] dark:border-[#232329]">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Security & Accounting
          </h2>
        </div>
        <div className="divide-y divide-[#E4E4E0] dark:divide-[#232329]">
          {rowToggle(
            'Biometric App Lock',
            'Require fingerprint or device PIN when opening The Watcher',
            preferences.biometricLock,
            () => void handleToggleBiometric(),
            Fingerprint,
          )}
          {rowToggle(
            'Screenshot Privacy (FLAG_SECURE)',
            'Hide balances in Android recent apps switcher and block screenshots',
            preferences.secureScreen,
            () => void updatePreferences({ secureScreen: !preferences.secureScreen }),
            Shield,
          )}
        </div>
      </section>

      {/* Ingestion & SIMs */}
      <section className="fintech-card overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#E4E4E0] dark:border-[#232329] flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Ingestion & Devices
          </h2>
          {sims.length > 0 && (
            <span className="text-[11px] text-zinc-500">
              {sims.map((s) => s.carrier).join(' · ')}
            </span>
          )}
        </div>
        <div className="divide-y divide-[#E4E4E0] dark:divide-[#232329]">
          {rowToggle(
            'Notification Listener (GPay / PayPal / Banks)',
            'Parse payment notifications cleanly with ±2m duplicate filtering',
            preferences.notificationsEnabled,
            () =>
              void updatePreferences({ notificationsEnabled: !preferences.notificationsEnabled }),
            Bell,
          )}
          <div className="p-4 flex gap-2.5">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void syncNow(false)}
              className="flex-1 py-2 px-3 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5"
            >
              <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
              Incremental Sync
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={() => void syncNow(true)}
              className="flex-1 py-2 px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              Full Inbox Resync
            </button>
          </div>
        </div>
      </section>

      {/* Custom Category Rules */}
      <section className="fintech-card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Category Rules
            </h2>
            <p className="text-xs text-zinc-500">Auto-assign category when keyword matches</p>
          </div>
          <button
            type="button"
            onClick={() => void handleRecategorize()}
            className="text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:underline"
          >
            Re-apply all
          </button>
        </div>

        <form onSubmit={handleAddRule} className="flex gap-2 mb-3">
          <input
            type="text"
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            placeholder="Keyword (e.g. zuku)"
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs text-zinc-900 dark:text-zinc-100 outline-none"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="px-2.5 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs text-zinc-900 dark:text-zinc-100 outline-none"
          >
            {LEDGER_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
            aria-label="Add rule"
          >
            <Plus size={15} />
          </button>
        </form>

        {categoryRules.length > 0 && (
          <div className="divide-y divide-[#E4E4E0] dark:divide-[#232329]">
            {categoryRules.map((rule) => (
              <div key={rule.id} className="py-2 flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
                    {rule.keyword}
                  </span>
                  <span className="text-zinc-400 mx-1.5">→</span>
                  <span className="text-zinc-600 dark:text-zinc-300">{rule.category}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRemoveRule(rule.id)}
                  className="text-zinc-400 hover:text-rose-600 p-1"
                  aria-label="Delete rule"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Backups & Export */}
      <section className="fintech-card p-4 space-y-2.5">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Export & Encrypted Backup
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="py-2.5 px-3 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5"
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setPassphraseMode('export')}
            className="py-2.5 px-3 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5"
          >
            <Upload size={14} />
            Encrypted Backup
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".twbackup,.json,application/json"
          className="hidden"
          onChange={(e) => void handleFilePicked(e)}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center justify-center gap-1.5"
          >
            <FolderUp size={14} />
            Restore Backup
          </button>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="py-2.5 px-3 rounded-xl border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center justify-center gap-1.5"
          >
            <Trash2 size={14} />
            Wipe Ledger
          </button>
        </div>
      </section>

      {/* Appearance */}
      <section className="fintech-card p-4">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-3">Appearance</h2>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: 'Light', Icon: Sun },
              { id: 'dark', label: 'Dark', Icon: Moon },
              { id: 'system', label: 'System', Icon: Monitor },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border ${
                theme === id
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                  : 'bg-[#F7F7F5] dark:bg-[#18181C] text-zinc-600 dark:text-zinc-400 border-[#E4E4E0] dark:border-[#232329]'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Open-Source GitHub Releases Updater */}
      <section className="fintech-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              App Updates (GitHub Releases / Obtainium)
            </h2>
            <p className="text-xs text-zinc-500">Installed: v{appVersion} · SHA-256 verified</p>
          </div>
        </div>

        <input
          type="text"
          value={repoInput}
          onChange={(e) => setRepoInput(e.target.value)}
          placeholder="owner/repo"
          className="w-full px-3 py-2 rounded-xl bg-[#F7F7F5] dark:bg-[#18181C] border border-[#E4E4E0] dark:border-[#232329] text-xs font-mono text-zinc-800 dark:text-zinc-200 outline-none"
        />

        <div className="flex gap-2">
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={() => void handleCheckUpdate()}
            className="flex-1 py-2.5 px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <RefreshCw size={13} className={checkingUpdate ? 'animate-spin' : ''} />
            {checkingUpdate ? 'Checking...' : 'Check for Update'}
          </button>
          <a
            href={`https://github.com/${repoInput}/releases`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2.5 rounded-xl border border-[#E4E4E0] dark:border-[#232329] text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1"
          >
            Releases <ExternalLink size={12} />
          </a>
        </div>

        {updateInfo?.updateAvailable && (
          <div className="fintech-subcard p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                v{updateInfo.latestVersion} available
              </span>
              {updateInfo.assetSize > 0 && (
                <span className="text-[11px] text-zinc-500 tabular-nums">
                  {(updateInfo.assetSize / 1024 / 1024).toFixed(1)} MB
                </span>
              )}
            </div>
            {updateInfo.releaseNotes && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-3">
                {updateInfo.releaseNotes}
              </p>
            )}
            <button
              type="button"
              disabled={installingUpdate}
              onClick={() => void handleInstallUpdate()}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
            >
              {installingUpdate ? 'Downloading & Verifying...' : 'Download & Install APK'}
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
        title="Wipe Local Ledger?"
        description="This deletes all saved transactions, custom rules, and budgets from this device. Export a backup first if you want to keep them."
        confirmLabel="Wipe Everything"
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
