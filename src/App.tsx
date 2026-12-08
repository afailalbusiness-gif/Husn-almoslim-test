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

      - name: Install dependencies & Inject Native Notifications
        run: |
          npm install @capacitor/core@6 @capacitor/local-notifications@6 --legacy-peer-deps
          node -e '
            const fs = require("fs");
            let code = fs.readFileSync("src/App.tsx", "utf8");
            if (!code.includes("@capacitor/local-notifications")) {
              code = "import { Capacitor } from \"@capacitor/core\";\nimport { LocalNotifications } from \"@capacitor/local-notifications\";\n" + code;
              code = code.replace("new Notification(", "if(Capacitor.isNativePlatform()){LocalNotifications.requestPermissions().then(()=>LocalNotifications.schedule({notifications:[{id:Math.floor(Math.random()*90000)+1,title:`${categoryLabel} · ${t.targetLabel}: ${targetCount}`,body:picked.text,schedule:{at:new Date(Date.now()+1000),allowWhileIdle:true}}]}));} new Notification(");
              code = code.replace("const handleRequestNotificationPermission = async () => {", "const handleRequestNotificationPermission = async () => { if(Capacitor.isNativePlatform()){await LocalNotifications.requestPermissions(); setPermissionState(\"granted\"); return;}");
              fs.writeFileSync("src/App.tsx", code);
            }
          '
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
