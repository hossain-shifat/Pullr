# Pullr — Setup Guide

Pullr is a **standalone Android app**. Nothing runs on a PC or server. yt-dlp, Python and FFmpeg are bundled inside the app by a native module, so you must build a native APK (Expo Go cannot run it).

> Only download content you are authorized to download and that complies with platform rules and law.

---
## WINDOWS — all commands in one place (PowerShell)

The project targets **Expo SDK 58** (React Native 0.88). `package.json` only lists `expo` itself; the Expo packages are installed by one `npx expo install` command so every version matches SDK 58.

```powershell
# ===== 1. INSTALL TOOLS (once; reopen PowerShell afterwards) =====
winget install OpenJS.NodeJS.LTS
winget install Git.Git
npm install -g eas-cli
eas login

# ===== 2. CLEAN INSTALL (every time you replace the project files) =====
cd E:\Projects\pullr
Remove-Item -Recurse -Force node_modules, package-lock.json, .expo -ErrorAction SilentlyContinue
npm install

# ===== 3. INSTALL EXPO PACKAGES AT SDK 58 VERSIONS (one command) =====
npx expo install expo-router react react-native react-native-screens react-native-safe-area-context expo-status-bar expo-font expo-splash-screen expo-constants expo-linking expo-clipboard expo-notifications expo-video expo-sqlite expo-file-system expo-sharing expo-intent-launcher expo-build-properties expo-modules-core @react-native-async-storage/async-storage @expo/vector-icons babel-preset-expo
npx expo install --fix
npx expo-doctor@latest          # fix anything it reports, or send it to me

# ===== 4. TEST THE JS BUNDLE LOCALLY (same step EAS runs) =====
npx expo export --platform android

# ===== 5. GIT + EAS (first time only) =====
git init
eas init                        # personal account; keep the projectId it writes into app.json
git add .
git commit -m "Pullr SDK 58"

# ===== 6. BUILD THE APK (cloud) =====
eas build -p android --profile preview --clear-cache
#   Generate a new Android Keystore? -> Y (first time only)
#   open the link on your phone, download + install the APK
#   uninstall any older Pullr build first
```

**Keep your EAS link:** if you overwrite `app.json`, copy back the `extra.eas.projectId` (and `owner`) block your old file had, or re-run `eas init`.

**Expo Go (SDK 58) is only a UI preview.** `npm start` + scanning the QR in Expo Go shows the screens, but the download engine and share-sheet need the native APK, so Home will say "Download engine not ready". Use the APK for real work.

Optional tests on your PC (Node 22+ and ffmpeg on PATH): `winget install Gyan.FFmpeg` then `npm test`.

---
## First launch
1. Open Pullr. The first analyze/download unpacks the bundled engine (few seconds).
2. Android asks for notification permission. Allow it (progress + completion notices).
3. Settings → Battery optimization → set Pullr to **Unrestricted** so long downloads are not killed.
4. Share a video from YouTube/Facebook → **Pullr**, or copy a link and open Pullr, or paste on Home.

## Where files go
Android MediaStore, visible in Gallery/Files:
- Video: `Movies/Pullr`
- Audio: `Music/Pullr`
Change the folder name in Settings → Download location. (Android only allows these standard media folders for apps that use MediaStore.)

## Keeping it working
- Sites change often. Settings → **Update yt-dlp** (Stable or Nightly) when a link stops working.
- Advanced: Settings → Advanced yt-dlp arguments, e.g. `--extractor-args youtube:player_client=android_vr`.

## Troubleshooting
| Problem | Fix |
|---|---|
| "Download engine not ready" | You are in Expo Go or an old APK. Install the APK from step 5. |
| Pullr missing from Share menu | Install the built APK (not Expo Go). Share receiving uses Expo's official `expo-sharing` (experimental in SDK 58). |
| EAS says `expo` is not installed | You ran it in the wrong folder. Use the project root. |
| Blue screen "Project is incompatible with this version of Expo Go" | Project SDK must match Expo Go's. This project is SDK 58: run the clean install + `npx expo install` steps above. |
| `Unable to resolve "react-native/asset-registry"` | Mixed SDK packages. Run the clean install + `npx expo install` steps above. |
| Package version warnings | `npx expo install --fix` |
| YouTube link fails / few formats | Update yt-dlp; try the advanced argument above. See MEMORY_CONTEXT.md "Known limitations". |
| `Cannot find module 'babel-preset-expo'` or npm says "up to date" after replacing code | Stale install. Run: `Remove-Item -Recurse -Force node_modules, package-lock.json, .expo -ErrorAction SilentlyContinue; npm install; npx expo install --fix` |
| `Service Unavailable` / `GraphQL request failed` from eas | Expo's servers are down or busy. Check https://status.expo.dev, wait a few minutes, run the command again. Not a project error. |
| EAS install step fails after changing package.json | Run `npm install` locally, then `git add . ; git commit -m "deps"` so `package-lock.json` matches. |
| Build fails at "Bundle JavaScript" | On your PC run `npx expo export --platform android`. It runs the same bundling step in seconds and prints the exact error. |
| Gradle fails at `compileReleaseKotlin` | In the EAS log open the **Run gradlew** phase, use the log search for `e: file` and copy those lines (lines starting `w:` are only warnings). |
| Build fails (other) | Open the build log link, copy the first red error, send it to me. |

## Maintenance
After every build/feature, update **MEMORY_CONTEXT.md** (build log + feature map).
