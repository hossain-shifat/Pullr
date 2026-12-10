<p align="center">
  <img src="docs/banner.png" alt="Pullr, video and audio downloader for Android" width="100%">
</p>

<h1 align="center">Pullr</h1>

<p align="center">
  A video and audio downloader that lives entirely on your Android phone.<br>
  yt-dlp and FFmpeg are bundled inside the app. No server, no account, no PC.
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Android-1B5E3A?style=flat-square">
  <img alt="Expo SDK" src="https://img.shields.io/badge/Expo%20SDK-58-1B5E3A?style=flat-square">
  <img alt="License" src="https://img.shields.io/badge/license-GPL--3.0-1B5E3A?style=flat-square">
  <a href="https://github.com/hossain-shifat/Pullr/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/hossain-shifat/Pullr?color=1B5E3A&style=flat-square&label=release"></a>
  <a href="https://github.com/hossain-shifat/Pullr/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/hossain-shifat/Pullr/total?color=1B5E3A&style=flat-square&label=downloads"></a>
</p>

<p align="center">
  <a href="https://github.com/hossain-shifat/Pullr/releases/latest"><b>Download</b></a> ·
  <a href="https://github.com/hossain-shifat/Pullr/releases"><b>Releases</b></a> ·
  <a href="#why-pullr-is-different">Why Pullr</a> ·
  <a href="#features">Features</a> ·
  <a href="#build-it">Build it</a> ·
  <a href="https://github.com/hossain-shifat/Pullr/issues">Issues</a>
</p>

---

## Download

Ready-made APKs are on the [**Releases tab**](https://github.com/hossain-shifat/Pullr/releases). Open the newest release and download the file ending in `.apk` under **Assets**.

[![Get the latest APK](https://img.shields.io/badge/Get%20the%20latest%20APK-1B5E3A?style=for-the-badge&logo=github&logoColor=white)](https://github.com/hossain-shifat/Pullr/releases/latest)

**Install**
1. Download the APK on your phone.
2. Open it. If Android asks, allow **Install unknown apps** for your browser or file manager.
3. Uninstall older Pullr builds first if the install fails.
4. Open Pullr, allow notifications, and set battery to **Unrestricted** so long downloads keep running.

Every release also includes **Source code (zip / tar.gz)**, so the source is always available with the APK, as the GPL requires.

Requires Android 10 or newer. Builds are for ARM phones (arm64-v8a and armeabi-v7a), not x86 emulators.

## Preview

<p align="center">
  <img src="docs/showcase.png" alt="Pullr screens: Home, quality sheet, downloads, details, settings" width="100%">
</p>

> These are design renders of the **Foresty** UI with sample data, not photos of a running phone. See [Status](#status).

| Home | Quality sheet | Downloads |
|:---:|:---:|:---:|
| <img src="docs/screens/home.png" width="240"> | <img src="docs/screens/quality.png" width="240"> | <img src="docs/screens/downloads.png" width="240"> |

| Details | Settings | Advanced arguments |
|:---:|:---:|:---:|
| <img src="docs/screens/details.png" width="240"> | <img src="docs/screens/settings.png" width="240"> | <img src="docs/screens/arguments.png" width="240"> |

**Player** (opens in landscape, rotate button switches to portrait)

<p align="center">
  <img src="docs/screens/player.png" alt="Landscape player" width="75%">
</p>

<details>
<summary>More screens</summary>

| Add links | Audio tab | Portrait player |
|:---:|:---:|:---:|
| <img src="docs/screens/links.png" width="240"> | <img src="docs/screens/qualityaudio.png" width="240"> | <img src="docs/screens/playerportrait.png" width="240"> |

| About | Privacy | Licenses |
|:---:|:---:|:---:|
| <img src="docs/screens/about.png" width="240"> | <img src="docs/screens/privacy.png" width="240"> | <img src="docs/screens/licenses.png" width="240"> |

</details>

---

## Why Pullr is different

Downloader apps often lean on a hosted backend, an account, or ads. Pullr is built so none of that is needed.

- **Everything runs on your phone.** yt-dlp, Python and FFmpeg ship inside the APK through a native module. There is no Express server, no remote database, no relay. The internet is used only to talk to the media site itself and to update yt-dlp.
- **Honest progress.** Progress, speed and time left come from yt-dlp's own output, and are combined across the separate video and audio streams. Cards show downloaded size against total size.
- **One clear choice.** A single quality sheet with Video and Audio tabs. Nothing starts until you pick an option, and a double tap cannot submit twice.
- **Chapters that stay.** If the source video has chapters, they are written into the file (MP4 and MKV) and checked afterwards.
- **Files land where you can see them.** Finished downloads go through Android MediaStore to `Movies/Pullr` and `Music/Pullr`, so Gallery and Files find them. Temporary files are deleted after publishing.
- **Built to survive the background.** A foreground service keeps long downloads alive, with progress in the notification.
- **Safer by default.** URL checks (scheme, credentials, private hosts), blocked dangerous yt-dlp flags, safe file names, and no raw file paths exposed to the UI.
- **A UI with its own character.** The **Foresty** theme: neumorphic raised and carved surfaces, forest greens, a floating dock that tucks away as you scroll, and springy motion that respects Android's "remove animations" setting.
- **Its own player.** Landscape by default, gesture controls, speed, chapters, A to B repeat, sleep timer, audio and subtitle tracks, and background play.

## Features

**Download**
- Paste a link, add several links at once, share from another app, or copy a link and open Pullr (clipboard detection is optional and never downloads by itself)
- Video by real resolution, MP4 or MKV, or audio in several formats
- Queue with pause, resume, cancel and retry
- Bandwidth limit, concurrency, file name options, auto clean
- In-app yt-dlp update (stable or nightly), plus advanced yt-dlp arguments for experts

**Library**
- Downloads page with search, filters and sorting
- Cards show size, speed, time left, resolution and length
- Details page with codecs, size, location and chapters
- Missing-file detection, history kept in SQLite

**Player**
- Swipe to seek, left side brightness, right side volume, double tap for 10 seconds, hold for 2x
- Lock controls, aspect ratio, repeat, A to B repeat, sleep timer
- Audio track and subtitle track pickers when the file has them
- Chapter list and seek bar chapter marks

**Look and feel**
- Foresty dark theme and a green-toned light theme
- Plus Jakarta Sans typography
- Phone, tablet and larger layouts

## Build it

Pullr uses a native module, so it needs a real APK. Expo Go cannot run the download engine.

**Requirements:** Node.js 22 or newer, and either the Android SDK (local build) or an Expo EAS account (cloud build).

```bash
git clone https://github.com/hossain-shifat/Pullr.git
cd Pullr
npm install

# Local build on a connected phone or emulator
npx expo prebuild --platform android --clean
npx expo run:android
```

Cloud build with EAS:

```bash
npm install -g eas-cli
eas login
eas init
eas build -p android --profile preview
```

Open the build link on your phone and install the APK. Or grab a ready build from the [Releases page](https://github.com/hossain-shifat/Pullr/releases/latest) and allow "Install unknown apps" for your browser or file manager. Uninstall older Pullr builds first.

**First launch**
1. The first analyze or download unpacks the engine, which takes a few seconds.
2. Allow notifications so you see progress.
3. Set battery optimization for Pullr to **Unrestricted** so long downloads are not killed.

**When a link stops working:** sites change often. Open Settings and update yt-dlp.

**Checks** (Node 22+, FFmpeg on your PATH):

```bash
npm test            # engine logic with real FFmpeg and SQLite
npm run lint:syntax
```

## Project layout

```
app/                  screens (Home, Downloads, Details, Settings, Arguments, About, Privacy, Legal, Licenses)
src/components/       UI kit, floating navbar, cards, quality sheet, player
src/engine/           download engine (queue, pipeline, chapters, verification), unit tested
src/state/            app state, polling, share intent, clipboard
src/theme/            Foresty tokens (dark and light)
src/lib/motion.jsx    animation helpers
modules/pullr-engine/ Kotlin native module (yt-dlp, FFmpeg, MediaStore, foreground service)
plugins/              Expo config plugin for the native module
docs/                 README images
```

## Status

- The engine logic is tested in Node with real FFmpeg and real SQLite.
- The Kotlin native module and the redesigned UI have **not yet been verified on a physical device**. Expect small fixes on first run.
- The preview images are design renders with sample data.

## Legal

- **Download only what you are allowed to.** Respect each site's terms and your local copyright law. Pullr does not remove or bypass DRM.
- **Google Play** does not allow apps that download YouTube content, so distribute the APK directly.
- **Licensing:** Pullr is released under the **GNU GPL v3.0** (see [LICENSE](LICENSE)) because it bundles GPL-3.0 code. If you give the APK to others, you must also offer them the source under the same terms.

Bundled components:

| Component | License |
|---|---|
| youtubedl-android | GPL-3.0 |
| yt-dlp | Unlicense |
| FFmpeg (as built in the `ffmpeg` artifact) | LGPL or GPL, depending on the build |
| Python runtime | PSF |
| React Native, Expo | MIT |
| Plus Jakarta Sans | OFL-1.1 |
| Feather icons | MIT |

The in-app **Licenses** screen lists every component.

## License

Copyright (C) 2026 Hossain Shifat

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, version 3. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY, without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the [LICENSE](LICENSE) file.
