import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pocketledger.app',
  appName: 'The Watcher',
  webDir: 'dist',
  liveUpdates: {
    appId: 'YOUR_APP_ID_FROM_APPFLOW', // Replace with your Ionic Appflow App ID
    channel: 'YOUR_CHANNEL_NAME_FROM_APPFLOW' // Replace with your desired channel (e.g., 'Production', 'Staging')
  }
};

export default config;
