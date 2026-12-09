import { createContext, useContext } from 'react';
import type {
  AppPreferences,
  BudgetMap,
  CategoryRule,
  SimCard,
  TransactionData,
  UpdateInfo,
} from '../utils/types';

export type PermissionState = 'granted' | 'denied' | 'unknown';

export interface LedgerContextValue {
  transactions: TransactionData[];
  loading: boolean;
  syncing: boolean;
  permissionStatus: PermissionState;
  sims: SimCard[];
  categoryRules: CategoryRule[];
  budgets: BudgetMap;
  preferences: AppPreferences;
  isLocked: boolean;
  availableUpdate: UpdateInfo | null;
  installingUpdate: boolean;
  updateProgress: number | null;
  dismissUpdate: () => void;
  installAvailableUpdate: () => Promise<void>;
  checkForUpdatesManually: () => Promise<UpdateInfo | null>;
  requestPermissions: () => Promise<void>;
  syncNow: (full?: boolean) => Promise<void>;
  addTransaction: (tx: TransactionData) => Promise<void>;
  updateTransaction: (tx: TransactionData) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  saveCategoryRules: (rules: CategoryRule[]) => Promise<void>;
  recategorizeAll: () => Promise<number>;
  saveBudgets: (budgets: BudgetMap) => Promise<void>;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  unlockWithBiometrics: () => Promise<boolean>;
  lockApp: () => void;
  reloadFromDb: () => Promise<unknown>;
  clearAllData: () => Promise<void>;
}

export const LedgerContext = createContext<LedgerContextValue | undefined>(undefined);

export const useLedger = (): LedgerContextValue => {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
};
