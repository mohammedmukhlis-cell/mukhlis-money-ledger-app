import React, { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { NotificationsListener } from 'capacitor-notifications-listener';
import { toast } from 'sonner';
import { DEFAULT_PREFERENCES, db } from '../utils/db';
import { AppUpdater, BiometricLock, SmsLedger, isNativeAndroid } from '../utils/nativeBridge';
import { categorizeTransaction } from '../utils/categorizer';
import {
  isDuplicateTransaction,
  parseNotificationTransaction,
  type NotificationEventPayload,
} from '../utils/notificationParser';
import { SmsParser } from '../utils/smsParser';
import type {
  AppPreferences,
  BudgetMap,
  CategoryRule,
  NativeSmsMessage,
  SimCard,
  TransactionData,
  UpdateInfo,
} from '../utils/types';
import { LedgerContext, type PermissionState } from './useLedger';

export const LedgerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [transactions, setTransactions] = useState<TransactionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<PermissionState>('unknown');
  const [sims, setSims] = useState<SimCard[]>([]);
  const [categoryRules, setCategoryRules] = useState<CategoryRule[]>([]);
  const [budgets, setBudgets] = useState<BudgetMap>({});
  const [preferences, setPreferences] = useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [isLocked, setIsLocked] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<number | null>(null);

  const rulesRef = useRef<CategoryRule[]>([]);
  const transactionsRef = useRef<TransactionData[]>([]);
  const prefsRef = useRef<AppPreferences>(DEFAULT_PREFERENCES);
  rulesRef.current = categoryRules;
  transactionsRef.current = transactions;
  prefsRef.current = preferences;

  const reloadFromDb = useCallback(async () => {
    const [txns, rules, savedBudgets, savedPrefs] = await Promise.all([
      db.getAllTransactions(),
      db.getMeta<CategoryRule[]>('categoryRules', []),
      db.getMeta<BudgetMap>('budgets', {}),
      db.getMeta<AppPreferences>('preferences', DEFAULT_PREFERENCES),
    ]);
    const mergedPrefs = { ...DEFAULT_PREFERENCES, ...savedPrefs };
    setTransactions(txns);
    setCategoryRules(rules);
    setBudgets(savedBudgets);
    setPreferences(mergedPrefs);
    return { txns, rules, savedBudgets, mergedPrefs };
  }, []);

  const refreshSims = useCallback(async () => {
    if (!isNativeAndroid()) return;
    try {
      const res = await SmsLedger.getActiveSims();
      const cleaned = (res.sims || []).map((s) => ({
        ...s,
        carrier: s.carrier.toUpperCase().includes('SAFARICOM')
          ? 'Safaricom'
          : s.carrier.toUpperCase().includes('AIRTEL')
            ? 'Airtel'
            : s.carrier || `SIM ${s.slot + 1}`,
      }));
      setSims(cleaned);
    } catch {
      // Optional metadata; ignore gracefully
    }
  }, []);

  const syncNow = useCallback(async (full = false) => {
    if (!isNativeAndroid()) return;
    setSyncing(true);
    try {
      const sinceDate = full ? 0 : await db.getMeta<number>('lastSmsTimestamp', 0);
      const { messages, maxDate } = await SmsLedger.syncSms({ sinceDate, limit: 4000 });

      const existingIds = new Set(transactionsRef.current.map((t) => t.transactionId));
      const parsed: TransactionData[] = [];

      for (const msg of messages) {
        const result = SmsParser.parse(msg.body, msg.address, new Date(msg.date), rulesRef.current);
        if (result.success && result.data) {
          const tx: TransactionData = {
            ...result.data,
            simSlot: msg.subId,
            smsReceivedAt: msg.date,
          };
          if (!existingIds.has(tx.transactionId)) {
            existingIds.add(tx.transactionId);
            parsed.push(tx);
          }
        }
      }

      if (parsed.length > 0) {
        await db.addTransactions(parsed);
        setTransactions((prev) =>
          [...parsed, ...prev].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
        );
        toast.success(`Synced ${parsed.length} new transaction${parsed.length === 1 ? '' : 's'}`);
      } else if (full) {
        toast.info('Ledger is already up to date');
      }

      if (maxDate > sinceDate) {
        await db.setMeta('lastSmsTimestamp', maxDate);
      }
      setPermissionStatus('granted');
      await refreshSims();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.toLowerCase().includes('permission')) {
        setPermissionStatus('denied');
      } else {
        toast.error(`Sync failed: ${msg}`);
      }
    } finally {
      setSyncing(false);
    }
  }, [refreshSims]);

  const unlockWithBiometrics = useCallback(async () => {
    if (!isNativeAndroid()) {
      setIsLocked(false);
      return true;
    }
    const res = await BiometricLock.authenticate({
      title: 'Unlock The Watcher',
      subtitle: 'Authenticate to open your financial ledger',
    });
    if (res.authenticated) {
      setIsLocked(false);
      return true;
    }
    if (res.error) toast.error(res.error);
    return false;
  }, []);

  // Boot initialization
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        await db.migrateLegacyLocalStorage();
        const { mergedPrefs } = await reloadFromDb();
        if (!active) return;

        if (isNativeAndroid()) {
          if (mergedPrefs.secureScreen) {
            await BiometricLock.setSecureScreen({ enabled: true });
          }
          if (mergedPrefs.biometricLock) {
            setIsLocked(true);
            void unlockWithBiometrics();
          }

          const perm = await SmsLedger.checkSmsPermissions();
          if (!active) return;
          if (perm.sms) {
            setPermissionStatus('granted');
            await syncNow(false);
          } else {
            setPermissionStatus('unknown');
          }
        } else {
          setPermissionStatus('granted');
        }
      } catch (e) {
        console.error('Initialization failed', e);
      } finally {
        if (active) setLoading(false);
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, [reloadFromDb, syncNow, unlockWithBiometrics]);

  // Live SMS & App lifecycle listeners
  useEffect(() => {
    if (!isNativeAndroid()) return;

    let smsSub: { remove: () => Promise<void> } | null = null;
    let appSub: { remove: () => Promise<void> } | null = null;

    const attach = async () => {
      smsSub = await SmsLedger.addListener('smsReceived', async (sms: NativeSmsMessage) => {
        const res = SmsParser.parse(sms.body, sms.address, new Date(sms.date), rulesRef.current);
        if (!res.success || !res.data) return;
        const tx: TransactionData = {
          ...res.data,
          simSlot: sms.subId,
          smsReceivedAt: sms.date,
        };
        if (isDuplicateTransaction(tx, transactionsRef.current)) return;

        await db.addTransactions([tx]);
        const currentMax = await db.getMeta<number>('lastSmsTimestamp', 0);
        if (sms.date > currentMax) {
          await db.setMeta('lastSmsTimestamp', sms.date);
        }
        setTransactions((prev) =>
          [tx, ...prev].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
        );
      });

      appSub = await CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive && prefsRef.current.biometricLock) {
          setIsLocked(true);
        } else if (isActive) {
          void syncNow(false);
        }
      });
    };

    void attach();
    return () => {
      void smsSub?.remove();
      void appSub?.remove();
    };
  }, [syncNow]);

  // Optional Notification Listener ingestion routed through unified Ledger state
  useEffect(() => {
    if (!isNativeAndroid() || !preferences.notificationsEnabled) return;

    let handle: { remove: () => Promise<void> } | null = null;
    const startNotif = async () => {
      try {
        const status = await NotificationsListener.isListening();
        if (!status.value) {
          await NotificationsListener.requestPermission();
          return;
        }
        handle = await NotificationsListener.addListener(
          'notificationReceivedEvent',
          async (event: NotificationEventPayload) => {
            const tx = parseNotificationTransaction(event, rulesRef.current);
            if (!tx || isDuplicateTransaction(tx, transactionsRef.current)) return;
            await db.addTransactions([tx]);
            setTransactions((prev) =>
              [tx, ...prev].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
            );
          },
        );
        await NotificationsListener.startListening({});
      } catch (e) {
        console.error('Notification listener setup failed', e);
      }
    };

    void startNotif();
    return () => {
      void handle?.remove();
    };
  }, [preferences.notificationsEnabled]);

  const requestPermissions = useCallback(async () => {
    if (!isNativeAndroid()) {
      setPermissionStatus('granted');
      return;
    }
    const res = await SmsLedger.requestSmsPermissions();
    if (res.sms) {
      setPermissionStatus('granted');
      await syncNow(true);
    } else {
      setPermissionStatus('denied');
      toast.error('SMS permission is required to read financial alerts');
    }
  }, [syncNow]);

  const addTransaction = useCallback(async (tx: TransactionData) => {
    await db.addTransactions([tx]);
    setTransactions((prev) =>
      [tx, ...prev].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
    );
  }, []);

  const updateTransaction = useCallback(async (tx: TransactionData) => {
    await db.updateTransaction(tx);
    setTransactions((prev) =>
      prev
        .map((item) => (item.transactionId === tx.transactionId ? tx : item))
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
    );
  }, []);

  const deleteTransaction = useCallback(async (id: string) => {
    await db.deleteTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.transactionId !== id));
  }, []);

  const saveCategoryRules = useCallback(async (rules: CategoryRule[]) => {
    setCategoryRules(rules);
    await db.setMeta('categoryRules', rules);
  }, []);

  const recategorizeAll = useCallback(async () => {
    let updatedCount = 0;
    const next = transactionsRef.current.map((t) => {
      const cat = categorizeTransaction(t.userLabel || t.otherParty, t.rawMessage, rulesRef.current);
      if (cat !== 'Uncategorized' && cat !== t.category) {
        updatedCount++;
        return { ...t, category: cat };
      }
      return t;
    });
    if (updatedCount > 0) {
      await db.addTransactions(next);
      setTransactions(next);
    }
    return updatedCount;
  }, []);

  const saveBudgets = useCallback(async (nextBudgets: BudgetMap) => {
    setBudgets(nextBudgets);
    await db.setMeta('budgets', nextBudgets);
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<AppPreferences>) => {
    const next = { ...prefsRef.current, ...patch };
    setPreferences(next);
    await db.setMeta('preferences', next);
    if (patch.secureScreen !== undefined && isNativeAndroid()) {
      await BiometricLock.setSecureScreen({ enabled: patch.secureScreen });
    }
  }, []);

  const lockApp = useCallback(() => {
    setIsLocked(true);
  }, []);

  // Silent check on cold launch (matching BitChord's approach)
  useEffect(() => {
    if (loading || !isNativeAndroid()) return;
    let cancelled = false;

    const check = async () => {
      try {
        const info = await AppUpdater.checkForUpdate({ repo: prefsRef.current.githubRepo });
        if (cancelled) return;
        const dismissed = localStorage.getItem('watcher_dismissed_update');
        if (info.updateAvailable && dismissed !== info.latestVersion) {
          setAvailableUpdate(info);
        }
      } catch {
        // Silent when offline or rate-limited
      }
    };

    void check();
    return () => {
      cancelled = true;
    };
  }, [loading]);

  const checkForUpdatesManually = useCallback(async (): Promise<UpdateInfo | null> => {
    const info = await AppUpdater.checkForUpdate({ repo: prefsRef.current.githubRepo });
    if (info.updateAvailable) {
      localStorage.removeItem('watcher_dismissed_update');
      setAvailableUpdate(info);
    }
    return info;
  }, []);

  const dismissUpdate = useCallback(() => {
    if (availableUpdate?.latestVersion) {
      localStorage.setItem('watcher_dismissed_update', availableUpdate.latestVersion);
    }
    setAvailableUpdate(null);
  }, [availableUpdate]);

  const installAvailableUpdate = useCallback(async () => {
    if (!availableUpdate?.downloadUrl || installingUpdate) return;
    setInstallingUpdate(true);
    setUpdateProgress(0);
    let listener: { remove: () => Promise<void> } | null = null;
    try {
      listener = await AppUpdater.addListener('updateProgress', (data) => {
        if (data.percent >= 0) setUpdateProgress(data.percent);
      });
      const res = await AppUpdater.downloadAndInstall({
        url: availableUpdate.downloadUrl,
        expectedSha256: availableUpdate.expectedSha256,
        filename: availableUpdate.assetName || `The_Watcher-v${availableUpdate.latestVersion}.apk`,
      });
      if (res.status === 'permission_required') {
        toast.info('Allow "Install unknown apps" in Android Settings, then tap Update Now again');
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'Update install failed');
    } finally {
      await listener?.remove();
      setInstallingUpdate(false);
      setUpdateProgress(null);
    }
  }, [availableUpdate, installingUpdate]);

  const clearAllData = useCallback(async () => {
    await db.clearAll();
    localStorage.removeItem('categoryRules');
    localStorage.removeItem('customCategoryRules');
    localStorage.removeItem('monthly_budgets');
    localStorage.removeItem('debug_all_sms');
    setTransactions([]);
    setCategoryRules([]);
    setBudgets({});
    setPreferences(DEFAULT_PREFERENCES);
    toast.success('All local ledger data cleared');
  }, []);

  return (
    <LedgerContext.Provider
      value={{
        transactions,
        loading,
        syncing,
        permissionStatus,
        sims,
        categoryRules,
        budgets,
        preferences,
        isLocked,
        availableUpdate,
        installingUpdate,
        updateProgress,
        dismissUpdate,
        installAvailableUpdate,
        checkForUpdatesManually,
        requestPermissions,
        syncNow,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        saveCategoryRules,
        recategorizeAll,
        saveBudgets,
        updatePreferences,
        unlockWithBiometrics,
        lockApp,
        reloadFromDb,
        clearAllData,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
};

export default LedgerProvider;
