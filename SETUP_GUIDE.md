# Pullr — Setup Guide

Pullr is a **standalone Android app**. Nothing runs on a PC or server. yt-dlp, Python and FFmpeg are bundled inside the app by a native module, so you must build a native APK (Expo Go cannot run it).

> Only download content you are authorized to download and that complies with platform rules and law.

---
## WINDOWS — all commands in one place (PowerShell)

```powershell
# ===== 1. INSTALL TOOLS (once; reopen PowerShell afterwards) =====
winget install OpenJS.NodeJS.LTS
winget install Git.Git
npm install -g eas-cli

# ===== 2. ONE-TIME ACCOUNT =====
eas login                      # free account at https://expo.dev/signup

# ===== 3. PROJECT (always run from the project ROOT) =====
cd E:\Projects\pullr
npm install
npx expo install --fix         # aligns package versions with the Expo SDK
npx expo-doctor                # fix anything it reports

# ===== 4. GIT + EAS PROJECT (once) =====
git init
git add .
git commit -m "Initial commit"
eas init                       # choose your personal account, create project
eas build:configure            # Android

# ===== 5. BUILD THE APK (cloud build, no Android Studio) =====
eas build -p android --profile preview
#   - Generate a new Android Keystore?  -> Y (first time)
#   - open the link it prints on your phone, download the APK, install it
#   - uninstall any older "development" Pullr build first

# ===== 6. TESTS ON YOUR PC (optional; needs ffmpeg on PATH and Node 22+) =====
winget install Gyan.FFmpeg
npm test
```

That's the whole setup. There is nothing to start on your PC; the APK works by itself.

Local build instead of EAS (optional, needs Android Studio + JDK 17):
```powershell
npx expo prebuild --platform android
npx expo run:android
```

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
| Pullr missing from Share menu | Install the built APK (not Expo Go). |
| EAS says `expo` is not installed | You ran it in the wrong folder. Use the project root. |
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
