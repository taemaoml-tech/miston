import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.miston.messenger',
  appName: 'Miston',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Використовуємо локальний bundle (webDir), а не віддалений сайт.
    // Це прибирає залежність від GitHub Pages і повʼязані баги.
  },
  plugins: {
    FirebaseMessaging: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
