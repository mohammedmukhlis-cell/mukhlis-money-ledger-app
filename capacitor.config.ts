import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pocketledger.app',
  appName: 'The Watcher',
  webDir: 'dist',
  plugins: {
    LiveUpdate: {
      appId: '298b8e78-25a4-4648-a27c-b8b45474359c', // Updated with your Capawesome Cloud App ID
      autoUpdateStrategy: 'none', // Changed to manual to allow immediate reload in App.tsx
      defaultChannel: 'production', // Set to 'production' as a common default channel
      readyTimeout: 30000, // Increased to 30s to prevent accidental rollbacks
      autoBlockRolledBackBundles: true, // Optional: Blocks bundles that caused a rollback
      autoDeleteBundles: true, // Optional: Automatically delete unused bundles
    },
  },
};

export default config;
