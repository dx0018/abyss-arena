import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.dx0018.abyssarena',
  appName: 'Abyss Arena',
  webDir: 'dist',
  backgroundColor: '#08070d',
  android: {
    backgroundColor: '#08070d',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  }
};

export default config;
