import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { NativeSmsMessage, SimCard, UpdateInfo } from './types';

export interface SmsLedgerPlugin {
  checkSmsPermissions(): Promise<{ sms: boolean; phone: boolean }>;
  requestSmsPermissions(): Promise<{ sms: boolean; phone: boolean }>;
  syncSms(options: { sinceDate?: number; limit?: number }): Promise<{
    messages: NativeSmsMessage[];
    maxDate: number;
  }>;
  getActiveSims(): Promise<{ sims: SimCard[] }>;
  addListener(
    eventName: 'smsReceived',
    listenerFunc: (sms: NativeSmsMessage) => void,
  ): Promise<PluginListenerHandle>;
}

export interface BiometricLockPlugin {
  isAvailable(): Promise<{ available: boolean; status: number }>;
  authenticate(options?: { title?: string; subtitle?: string }): Promise<{
    authenticated: boolean;
    error?: string;
  }>;
  setSecureScreen(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
  getSecureScreen(): Promise<{ enabled: boolean }>;
}

export interface ShareExportPlugin {
  shareFile(options: {
    filename: string;
    content: string;
    mimeType: string;
    title?: string;
  }): Promise<{ shared: boolean }>;
}

export interface AppUpdaterPlugin {
  getAppVersion(): Promise<{ versionName: string; versionCode: number }>;
  checkForUpdate(options?: { repo?: string }): Promise<UpdateInfo>;
  downloadAndInstall(options: {
    url: string;
    expectedSha256?: string;
    filename?: string;
  }): Promise<{ status: 'installing' | 'permission_required'; sha256?: string }>;
  addListener(
    eventName: 'updateProgress',
    listenerFunc: (data: { percent: number; downloaded: number; total: number }) => void,
  ): Promise<PluginListenerHandle>;
}

const SmsLedgerNative = registerPlugin<SmsLedgerPlugin>('SmsLedger');
const BiometricLockNative = registerPlugin<BiometricLockPlugin>('BiometricLock');
const ShareExportNative = registerPlugin<ShareExportPlugin>('ShareExport');
const AppUpdaterNative = registerPlugin<AppUpdaterPlugin>('AppUpdater');

export const isNativeAndroid = (): boolean =>
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

export const SmsLedger: SmsLedgerPlugin = {
  async checkSmsPermissions() {
    if (!isNativeAndroid()) return { sms: false, phone: false };
    return SmsLedgerNative.checkSmsPermissions();
  },
  async requestSmsPermissions() {
    if (!isNativeAndroid()) return { sms: false, phone: false };
    return SmsLedgerNative.requestSmsPermissions();
  },
  async syncSms(options) {
    if (!isNativeAndroid()) return { messages: [], maxDate: options.sinceDate ?? 0 };
    return SmsLedgerNative.syncSms(options);
  },
  async getActiveSims() {
    if (!isNativeAndroid()) return { sims: [] };
    return SmsLedgerNative.getActiveSims();
  },
  async addListener(eventName, listenerFunc) {
    if (!isNativeAndroid()) {
      return { remove: async () => undefined };
    }
    return SmsLedgerNative.addListener(eventName, listenerFunc);
  },
};

export const BiometricLock: BiometricLockPlugin = {
  async isAvailable() {
    if (!isNativeAndroid()) return { available: false, status: -1 };
    return BiometricLockNative.isAvailable();
  },
  async authenticate(options) {
    if (!isNativeAndroid()) return { authenticated: true };
    return BiometricLockNative.authenticate(options);
  },
  async setSecureScreen(options) {
    if (!isNativeAndroid()) return { enabled: options.enabled };
    return BiometricLockNative.setSecureScreen(options);
  },
  async getSecureScreen() {
    if (!isNativeAndroid()) return { enabled: false };
    return BiometricLockNative.getSecureScreen();
  },
};

export const ShareExport: ShareExportPlugin = {
  async shareFile(options) {
    if (isNativeAndroid()) {
      return ShareExportNative.shareFile(options);
    }
    const blob = new Blob([options.content], { type: options.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = options.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { shared: true };
  },
};

export const AppUpdater: AppUpdaterPlugin = {
  async getAppVersion() {
    if (!isNativeAndroid()) return { versionName: '1.0.0', versionCode: 100 };
    return AppUpdaterNative.getAppVersion();
  },
  async checkForUpdate(options) {
    if (isNativeAndroid()) {
      return AppUpdaterNative.checkForUpdate(options);
    }
    const repo = options?.repo || 'mohammedmukhlis-cell/mukhlis-money-ledger-app';
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      tag_name?: string;
      body?: string;
      html_url?: string;
      assets?: Array<{ name: string; browser_download_url: string; size: number; digest?: string }>;
    };
    const apk = data.assets?.find((a) => a.name.toLowerCase().endsWith('.apk'));
    const latestVersion = (data.tag_name || '1.0.0').replace(/^v/, '');
    return {
      updateAvailable: latestVersion !== '1.0.0' && Boolean(apk),
      currentVersion: '1.0.0',
      latestVersion,
      tagName: data.tag_name,
      releaseNotes: data.body || '',
      downloadUrl: apk?.browser_download_url || '',
      assetSize: apk?.size || 0,
      assetName: apk?.name || '',
      expectedSha256: apk?.digest?.replace(/^sha256:/i, '') || '',
      htmlUrl: data.html_url || '',
    };
  },
  async downloadAndInstall(options) {
    if (!isNativeAndroid()) {
      window.open(options.url, '_blank', 'noopener,noreferrer');
      return { status: 'installing' };
    }
    return AppUpdaterNative.downloadAndInstall(options);
  },
  async addListener(eventName, listenerFunc) {
    if (!isNativeAndroid()) {
      return { remove: async () => undefined };
    }
    return AppUpdaterNative.addListener(eventName, listenerFunc);
  },
};
