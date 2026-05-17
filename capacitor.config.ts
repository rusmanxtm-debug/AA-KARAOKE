import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aa.karaoke',
  appName: 'AA Karaoke System',
  // Load local bootstrapper
  webDir: 'assets/mobile',
  server: {
    // Allow navigation to any IP (so we can redirect to the configured server)
    allowNavigation: ['*'],
    cleartext: true
  }
};

export default config;
