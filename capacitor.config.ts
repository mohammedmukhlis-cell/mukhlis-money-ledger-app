import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pocketledger.app',
  appName: 'The Watcher',
  webDir: 'dist',
  plugins: {
    LiveUpdate: {
      appId: '298b8e78-25a4-4648-a27c-b8b45474359c', // Updated with your Capawesome Cloud App ID
      autoUpdateStrategy: 'background', // Recommended: 'background' to download updates in the background
      defaultChannel: 'production', // Set to 'production' as a common default channel
      readyTimeout: 10000, // Recommended: Timeout in ms for app to signal readiness before rollback
      autoBlockRolledBackBundles: true, // Optional: Blocks bundles that caused a rollback
      autoDeleteBundles: true, // Optional: Automatically delete unused bundles
    },
  },
};

export default config;
