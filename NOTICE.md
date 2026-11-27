# Licensing and redistribution notice

Pullr bundles the following components inside the Android app:

| Component | License | Notes |
|---|---|---|
| youtubedl-android (`io.github.junkfood02.youtubedl-android`) | **GPL-3.0** | Wrapper that runs yt-dlp + Python on Android |
| yt-dlp | Unlicense | Media extraction |
| FFmpeg build inside the `ffmpeg` artifact | LGPL/GPL (depends on the build) | Merging, chapters |
| Python runtime inside the library | PSF | Bundled by youtubedl-android |
| React Native, Expo | MIT | |

What this means:
- Because GPL-3.0 code is linked into the app, a distributed Pullr APK must be offered under GPL-3.0-compatible terms **with its source code**. Keep this repository's source available to anyone you give the APK to.
- Personal use on your own devices has no redistribution obligations.
- Google Play's policy prohibits apps that download YouTube content. Distribute the APK directly (not via Play).
- Download only content you are authorized to download. Pullr does not circumvent DRM.
