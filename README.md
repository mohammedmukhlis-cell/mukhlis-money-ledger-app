# The Watcher

**The Watcher** is an offline-first personal finance ledger built with React 19, TypeScript, Tailwind CSS v4, and Capacitor 8 for Android. It reads financial SMS messages locally on your device for M-Pesa (including Fuliza, M-Shwari, Pochi la Biashara, Paybill, Buy Goods, Agent Withdraw/Deposit, and Reversals), Airtel Money, and Kenyan banks, alongside optional payment notifications.

## Privacy Architecture

- **100% On-Device Processing:** Zero analytics SDKs, zero cloud telemetry, zero external servers. All parsing and IndexedDB storage remain strictly inside app-private storage.
- **Native Sender Filtering:** `SmsLedgerPlugin` and `SmsBroadcastReceiver` only forward messages matching financial senders (`M-PESA`, `Airtel`, Kenyan banks) to the WebView—personal SMS threads and OTPs never enter the ledger.
- **Screen & App Protection:** Supports hardware Biometric / Device PIN unlock (`BiometricPrompt`), `FLAG_SECURE` recents/screenshot blocking, `android:allowBackup="false"`, and PBKDF2 + AES-256-GCM encrypted portable backups (`.twbackup`).

## Open-Source Updates

Updates are built transparently by GitHub Actions and published to **GitHub Releases** with companion `.sha256` checksums:

- **In-App Updater:** `AppUpdaterPlugin` checks `https://api.github.com/repos/mohammedmukhlis-cell/mukhlis-money-ledger-app/releases/latest`, verifies the SHA-256 digest of the downloaded APK before opening the Android installer, and requires zero proprietary update services.
- **Obtainium Compatible:** Add `https://github.com/mohammedmukhlis-cell/mukhlis-money-ledger-app` in [Obtainium](https://github.com/ImranR98/Obtainium) for automatic open-source release tracking.

## Local Development

### Prerequisites

- Node.js 20+
- JDK 21 & Android SDK (Platform 35/36) for Android APK builds

### Commands

```bash
npm ci
npm run lint
npx tsc -b
npm test -- --run
npm run build
npx cap sync android
cd android && ./gradlew :app:assembleRelease
```

## License

MIT
