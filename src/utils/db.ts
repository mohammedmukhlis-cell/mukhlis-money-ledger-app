import type { AppPreferences, BudgetMap, CategoryRule, TransactionData } from './types';

const DB_NAME = 'TheWatcherDB';
const DB_VERSION = 2;
const TX_STORE = 'transactions';
const META_STORE = 'meta';

export const DEFAULT_PREFERENCES: AppPreferences = {
  privacyMode: false,
  biometricLock: false,
  secureScreen: false,
  notificationsEnabled: false,
  githubRepo: 'mohammedmukhlis-cell/mukhlis-money-ledger-app',
};

interface EncryptedBackupEnvelope {
  format: 'THE_WATCHER_BACKUP';
  version: 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

interface BackupPayload {
  version: 2;
  exportedAt: string;
  transactions: Array<Omit<TransactionData, 'timestamp'> & { timestamp: string }>;
  categoryRules: CategoryRule[];
  budgets: BudgetMap;
  preferences: AppPreferences;
}

const normalizeTransaction = (raw: TransactionData): TransactionData => {
  const safeAmount = Number(raw.amount);
  const safeCost = raw.transactionCost !== undefined ? Number(raw.transactionCost) : 0;
  const safeBalance = raw.balance !== undefined ? Number(raw.balance) : undefined;
  return {
    ...raw,
    timestamp: raw.timestamp instanceof Date ? raw.timestamp : new Date(raw.timestamp),
    amount: Number.isFinite(safeAmount) && safeAmount >= 0 ? safeAmount : 0,
    transactionCost: Number.isFinite(safeCost) && safeCost >= 0 ? safeCost : 0,
    balance: safeBalance !== undefined && Number.isFinite(safeBalance) ? safeBalance : undefined,
  };
};

const toBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const fromBase64 = (b64: string): Uint8Array<ArrayBuffer> => {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const deriveAesKey = async (
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: KeyUsage[],
): Promise<CryptoKey> => {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usage,
  );
};

export const escapeCsvCell = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const generateCsv = (transactions: TransactionData[]): string => {
  const headers = [
    'Date ISO',
    'Transaction ID',
    'Provider',
    'Type',
    'Currency',
    'Amount',
    'Fee',
    'Balance',
    'Party',
    'Label',
    'Category',
    'Internal Transfer',
    'Source',
    'Notes',
  ];
  const rows = transactions.map((t) => [
    t.timestamp instanceof Date ? t.timestamp.toISOString() : new Date(t.timestamp).toISOString(),
    t.transactionId,
    t.provider,
    t.type,
    t.currency || 'KES',
    t.amount,
    t.transactionCost ?? 0,
    t.balance ?? '',
    t.otherParty,
    t.userLabel || '',
    t.category || 'Uncategorized',
    t.isInternalTransfer ? 'Yes' : 'No',
    t.source || 'SMS',
    t.notes || '',
  ]);
  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join('\n');
};

export const db = {
  async open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const database = (event.target as IDBOpenDBRequest).result;
        let txStore: IDBObjectStore;
        if (!database.objectStoreNames.contains(TX_STORE)) {
          txStore = database.createObjectStore(TX_STORE, { keyPath: 'transactionId' });
          txStore.createIndex('timestamp', 'timestamp', { unique: false });
          txStore.createIndex('type', 'type', { unique: false });
          txStore.createIndex('provider', 'provider', { unique: false });
        } else {
          txStore = request.transaction!.objectStore(TX_STORE);
          if (!txStore.indexNames.contains('provider')) {
            txStore.createIndex('provider', 'provider', { unique: false });
          }
        }
        if (!database.objectStoreNames.contains(META_STORE)) {
          database.createObjectStore(META_STORE, { keyPath: 'key' });
        }
      };
    });
  },

  async getMeta<T>(key: string, fallback: T): Promise<T> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction([META_STORE], 'readonly');
      const store = tx.objectStore(META_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const record = req.result as { key: string; value: T } | undefined;
        resolve(record ? record.value : fallback);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async setMeta<T>(key: string, value: T): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const tx = database.transaction([META_STORE], 'readwrite');
      const store = tx.objectStore(META_STORE);
      store.put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async migrateLegacyLocalStorage(): Promise<void> {
    try {
      localStorage.removeItem('debug_all_sms');

      const existingRules = await this.getMeta<CategoryRule[] | null>('categoryRules', null);
      const legacyRulesRaw = localStorage.getItem('categoryRules') || localStorage.getItem('customCategoryRules');
      if (existingRules === null && legacyRulesRaw) {
        const parsed = JSON.parse(legacyRulesRaw);
        if (Array.isArray(parsed)) {
          const normalized: CategoryRule[] = parsed
            .filter((r) => r && typeof r.keyword === 'string' && typeof r.category === 'string')
            .map((r, idx) => ({
              id: r.id || `rule_${Date.now()}_${idx}`,
              keyword: r.keyword,
              category: r.category,
            }));
          await this.setMeta('categoryRules', normalized);
        }
      }

      const existingBudgets = await this.getMeta<BudgetMap | null>('budgets', null);
      const legacyBudgetsRaw = localStorage.getItem('monthly_budgets');
      if (existingBudgets === null && legacyBudgetsRaw) {
        const parsed = JSON.parse(legacyBudgetsRaw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          await this.setMeta('budgets', parsed as BudgetMap);
        }
      }
    } catch {
      // Ignore malformed legacy entries cleanly
    }
  },

  async addTransactions(transactions: TransactionData[]): Promise<void> {
    if (transactions.length === 0) return;
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([TX_STORE], 'readwrite');
      const store = transaction.objectStore(TX_STORE);
      for (const tx of transactions) {
        store.put(normalizeTransaction(tx));
      }
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async getAllTransactions(): Promise<TransactionData[]> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([TX_STORE], 'readonly');
      const store = transaction.objectStore(TX_STORE);
      const request = store.getAll();
      request.onsuccess = () => {
        const results = (request.result as TransactionData[]).map(normalizeTransaction);
        results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  },

  async updateTransaction(transactionData: TransactionData): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([TX_STORE], 'readwrite');
      const store = transaction.objectStore(TX_STORE);
      store.put(normalizeTransaction(transactionData));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async deleteTransaction(id: string): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([TX_STORE], 'readwrite');
      const store = transaction.objectStore(TX_STORE);
      store.delete(id);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async clearAll(): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([TX_STORE, META_STORE], 'readwrite');
      transaction.objectStore(TX_STORE).clear();
      transaction.objectStore(META_STORE).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async exportEncryptedBackup(passphrase: string): Promise<string> {
    if (!passphrase || passphrase.length < 4) {
      throw new Error('Passphrase must be at least 4 characters');
    }
    const [transactions, categoryRules, budgets, preferences] = await Promise.all([
      this.getAllTransactions(),
      this.getMeta<CategoryRule[]>('categoryRules', []),
      this.getMeta<BudgetMap>('budgets', {}),
      this.getMeta<AppPreferences>('preferences', DEFAULT_PREFERENCES),
    ]);
    const payload: BackupPayload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      transactions: transactions.map((t) => ({
        ...t,
        timestamp: t.timestamp.toISOString(),
      })),
      categoryRules,
      budgets,
      preferences,
    };

    const iterations = 200_000;
    const salt = new Uint8Array(new ArrayBuffer(16));
    const iv = new Uint8Array(new ArrayBuffer(12));
    crypto.getRandomValues(salt);
    crypto.getRandomValues(iv);

    const key = await deriveAesKey(passphrase, salt, iterations, ['encrypt']);
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const encrypted = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded),
    );

    const envelope: EncryptedBackupEnvelope = {
      format: 'THE_WATCHER_BACKUP',
      version: 2,
      kdf: 'PBKDF2-SHA256',
      iterations,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ciphertext: toBase64(encrypted),
    };
    return JSON.stringify(envelope, null, 2);
  },

  async importEncryptedBackup(
    rawEnvelope: string,
    passphrase: string,
  ): Promise<{ transactions: number; rules: number; budgets: number }> {
    const envelope = JSON.parse(rawEnvelope) as EncryptedBackupEnvelope;
    if (envelope?.format !== 'THE_WATCHER_BACKUP' || envelope?.version !== 2) {
      throw new Error('Unrecognized backup file format');
    }

    const salt = fromBase64(envelope.salt);
    const iv = fromBase64(envelope.iv);
    const ciphertext = fromBase64(envelope.ciphertext);
    const key = await deriveAesKey(passphrase, salt, envelope.iterations || 200_000, ['decrypt']);

    let plaintext: ArrayBuffer;
    try {
      plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    } catch {
      throw new Error('Incorrect passphrase or corrupted backup');
    }

    const decoded = JSON.parse(new TextDecoder().decode(plaintext)) as BackupPayload;
    const txns: TransactionData[] = (decoded.transactions || []).map((t) =>
      normalizeTransaction({
        ...t,
        timestamp: new Date(t.timestamp),
        source: t.source || 'IMPORT',
      }),
    );

    await this.addTransactions(txns);
    if (Array.isArray(decoded.categoryRules)) {
      await this.setMeta('categoryRules', decoded.categoryRules);
    }
    if (decoded.budgets && typeof decoded.budgets === 'object') {
      await this.setMeta('budgets', decoded.budgets);
    }
    if (decoded.preferences && typeof decoded.preferences === 'object') {
      await this.setMeta('preferences', { ...DEFAULT_PREFERENCES, ...decoded.preferences });
    }

    return {
      transactions: txns.length,
      rules: decoded.categoryRules?.length || 0,
      budgets: decoded.budgets ? Object.keys(decoded.budgets).length : 0,
    };
  },
};
