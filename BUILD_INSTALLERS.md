# Building Native Installers (`.dmg`, `.exe`, `.apk`, iOS)

DayLedger packages the exact same React + Vite + Supabase bundle (`dist/`) into native apps for every platform:

- **macOS (`.dmg`)** via **Electron** (`electron-builder`)
- **Windows (`.exe`)** via **Electron** (`electron-builder`)
- **Android (`.apk`)** via **Capacitor**
- **iOS (Xcode project)** via **Capacitor**

---

## Automatic Cloud Build (Recommended — No Extra SDKs Needed)

1. Push this repo to a **private** GitHub repository.
2. In GitHub **Settings → Secrets and variables → Actions**, add:
   - `VITE_SUPABASE_URL` — your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` — your Supabase anon public key *(never `service_role`)*
3. Open the **Actions** tab → select **Build Native Installers (DMG, EXE, APK)** → click **Run workflow** (or push a tag like `git tag v1.0.0 && git push --tags`).
4. When finished, download the 3 artifacts:
   - `DayLedger-macOS-DMG` → `.dmg` installer for macOS
   - `DayLedger-Windows-EXE` → `.exe` installer for Windows
   - `DayLedger-Android-APK` → `.apk` installer for Android

---

## Local Build Commands (Optional)

### macOS `.dmg` (on macOS)
```bash
npm run build
npm run dist:mac
```
Output is saved in `release/*.dmg`.

### Windows `.exe` (on Windows)
```bash
npm run build
npm run dist:win
```
Output is saved in `release/*.exe`.

### Android `.apk` (requires Android Studio / SDK)
```bash
npm run build
npm run cap:add:android   # first time only
npm run cap:sync
cd android && ./gradlew assembleDebug
```
Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

### iOS (on macOS with Xcode)
```bash
npm run build
npm run cap:add:ios       # first time only
npm run cap:sync
npx cap open ios
```
Sign with your Apple Developer account in Xcode to install on iPhone/iPad or publish to TestFlight.
