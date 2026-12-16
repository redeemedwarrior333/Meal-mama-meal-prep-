import type { CapacitorConfig } from '@capacitor/cli';

// Capacitor wraps the built web app (dist/) in a native Android WebView.
// hostname is set to the Firebase auth domain so the app's origin is an
// authorized domain and Firebase sign-in works inside the APK.
const config: CapacitorConfig = {
  appId: 'com.redeemedwarrior.mealmama',
  appName: 'Meal Mama Meal Prep',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'gen-lang-client-0101236706.firebaseapp.com',
  },
};

export default config;
