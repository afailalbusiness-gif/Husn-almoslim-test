name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Setup Java 21
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '21'

      - name: Install dependencies & Build Web App
        run: |
          npm install --legacy-peer-deps
          npm install @capacitor/core@6 @capacitor/local-notifications@6 --legacy-peer-deps
          cat << 'EOF' > fix_and_inject.cjs
          const fs = require('fs');
          let code = fs.readFileSync('src/App.tsx', 'utf8');
          if (!code.includes('Capacitor.isNativePlatform')) {
            const importLine = "import { Capacitor } from '@capacitor/core';\nimport { LocalNotifications } from '@capacitor/local-notifications';\n";
            code = importLine + code;
            const helperFn = `
          if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
            const origNotif = window.Notification;
            window.Notification = function(title, options) {
              LocalNotifications.requestPermissions().then((p) => {
                if (p.display === 'granted') {
                  LocalNotifications.schedule({
                    notifications: [{
                      id: Math.floor(Math.random() * 90000) + 1,
                      title: title,
                      body: (options && options.body) || '',
                      schedule: { at: new Date(Date.now() + 1000), allowWhileIdle: true }
                    }]
                  });
                }
              }).catch(() => {});
              return origNotif ? new origNotif(title, options) : {};
            };
            Object.defineProperty(window.Notification, 'permission', { get: () => 'granted' });
            window.Notification.requestPermission = async () => {
              const res = await LocalNotifications.requestPermissions();
              return res.display === 'granted' ? 'granted' : 'denied';
            };
          }
          `;
            code = code.replace('export default function App()', helperFn + '\nexport default function App()');
            fs.writeFileSync('src/App.tsx', code);
          }
          EOF
          node fix_and_inject.cjs
          npm run build

      - name: Setup Capacitor & Android
        run: |
          npm install @capacitor/cli@6 @capacitor/android@6 --legacy-peer-deps
          WEB_DIR="dist"
          if [ ! -d "dist" ] && [ -d "build" ]; then WEB_DIR="build"; fi
          rm -f capacitor.config.ts capacitor.config.js
          cat << EOF > capacitor.config.json
          {
            "appId": "com.hisn.muslim.app",
            "appName": "حصن المسلم",
            "webDir": "$WEB_DIR"
          }
          EOF
          npx cap add android
          sed -i 's/<uses-permission android:name="android.permission.INTERNET" \/>/<uses-permission android:name="android.permission.INTERNET" \/>\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" \/>\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" \/>\n    <uses-permission android:name="android.permission.USE_EXACT_ALARM" \/>\n    <uses-permission android:name="android.permission.WAKE_LOCK" \/>/g' android/app/src/main/AndroidManifest.xml
          npx cap sync android

      - name: Build Debug APK
        run: |
          cd android
          chmod +x gradlew
          ./gradlew assembleDebug

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: Hisn-Almuslim-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
