# Pullr — Memory Context

> **Rule:** update this file on EVERY build. Add an entry at the top of "Build log" and refresh "Feature map" / "Known limitations" if anything changed.

## Current state
- **Standalone Android app** (React Native + Expo **SDK 58** (RN 0.88), expo-router). **No server, no Express, no remote DB.** The previous server-based design was removed completely in v2.0.0.
- Design source of truth: `Pullr___Video___Audio_Downloader_UI-png.zip` (11 PNG screens). Tokens: `src/theme/tokens.js`.
- **Latest build:** v2.6.8 (build 30).
- **Verification status:** engine logic tested in Node with real FFmpeg + real SQLite (fake yt-dlp/MediaStore). **The Kotlin native module and the APK have NOT been compiled or run** (no Android SDK/network in the build sandbox). Expect first-build fixes. Not yet compared pixel-by-pixel with the designs.

## Architecture
```
React Native UI (app/, src/components)
   -> AppContext (src/state)                      state, polling, share intent, clipboard
   -> engine (src/engine/localEngine.js)          queue, pipeline, chapters, persistence  [pure JS, unit-tested]
        -> native module PullrEngine (Kotlin)     yt-dlp+Python+FFmpeg (youtubedl-android), MediaStore, foreground service
        -> SQLite (expo-sqlite)                   jobs + settings
        -> app-private temp dir (pullr-tmp/)      partial/merged files; deleted after publish
Finished file -> MediaStore (Movies/<folder> video, Music/<folder> audio) -> content:// URI stored in the job
```
Internet is used only to talk to the media platforms themselves (yt-dlp) and to update yt-dlp.

## Folder map
| Path | Purpose |
|---|---|
| `app/` | Screens: `index` (Home), `downloads`, `settings`, `details/[id]`, `_layout`, `+native-intent` |
| `src/components/` | Shell (bottom nav / 72 rail / 232 sidebar), QualitySheet, FormatTable, MediaCard, DownloadCards, AddLinksModal, ClipboardBanner, MenuSheet, PlayerModal, Ui |
| `src/state/AppContext.jsx` | UI state, polling (1 s live / 5 s idle), analyze, selection, share intent, clipboard, toasts, notifications |
| `src/engine/localEngine.js` | The download engine (dependency-injected so it runs in Node tests) |
| `src/engine/runtime.js` | Wires native module + expo-sqlite + expo-file-system into the engine |
| `src/engine/lib/` | `formats`, `chapters`, `ffmpegParse`, `errors`, `settings`, `jobStore`, `extractResponse`, `urlCheck`, `names` |
| `modules/pullr-engine/` | Expo native module (Kotlin) + `PullrKeepAliveService` (foreground service) |
| `plugins/withPullrEngine.js` | Config plugin: forces `useLegacyPackaging` so native binaries are extracted/executable |
| `tests/run.mjs` | Logic + engine integration tests (`npm test`) |
| `NOTICE.md` | Licensing/redistribution (GPL-3.0 implications) |

## Feature map
1. **URL input:** paste/type/clear/Analyze; "Add links" modal (multi-line, detected list, Analyze N; extras queued and auto-advance).
2. **Share sheet:** official `expo-sharing` receiver (`useIncomingShare`, plugin `android.enabled`, `text/plain`; marked experimental by Expo in SDK 58). `+native-intent.js` sends the `expo-sharing` deep link to Home. Shared text → extract URLs → prefer known platform → auto analyze; extras queued; invalid → toast; payloads cleared after handling.
3. **Clipboard:** checked on app open/foreground only; known-platform URLs; banner Analyze/Dismiss; same URL never repeated; toggle in Settings; denied permission ignored.
4. **Extraction:** native `extract` (`yt-dlp --dump-single-json`), 10-min cache; platform from extractor key; live/too-long rejected; errors mapped to friendly codes (`src/engine/lib/errors.js`).
5. **Formats:** audio options (deduped, ≤6, first = Best available) + one video option per real height (H.264→MP4 when m4a audio exists, else MKV; MKV preference forces MKV). Sizes only from extractor, else "Size unavailable". `parts` = per-stream sizes for progress.
6. **Single selection** across sheet/quick-pick/table; Download disabled until selected; duplicate-submit guard; navigate only after job persisted.
7. **Download pipeline:** queued → preparing → downloading → merging → embedding → verifying → completed (+ paused/cancelled/failed). Real progress parsed from yt-dlp output (multi-stream aggregation). Merge by yt-dlp/FFmpeg (copy, no re-encode). Pause = kill process, keep `.part`; resume = `--continue`. Interrupted jobs (app killed) become `paused` on next launch. Max concurrent, bandwidth limit, filename template, extra yt-dlp args (dangerous flags blocked).
8. **Chapters (video only, only if the source has them):** canonical `universal-video-chapters` v1 (validated). FFmpeg stream-copy with `-map_chapters`: MP4 (`-f mp4`, QuickTime chapter track + chpl; verified by FFmpeg re-read AND an atom scan `tref/chap/gmhd` in Kotlin) and MKV (`-f matroska`, native chapters). If FFmpeg exe is missing and the source chapters came from yt-dlp, falls back to `--embed-chapters` and marks status `unverified`. On failed verification the file is kept and chapters marked `failed` (never claimed preserved).
9. **Verification ("ffprobe"):** youtubedl-android bundles ffmpeg but not ffprobe, so verification parses `ffmpeg -i` output (`ffmpegParse.js`): streams, duration, chapters.
10. **Storage:** final file published to MediaStore (`Movies/<folder>`, `Music/<folder>`, folder name configurable). Job stores content URI; temp files deleted. Free-space preflight (needs ~1.2–1.5× estimated size). minSdk 29.
11. **Downloads page:** design cards, per-status menus (pause/resume/cancel/retry/details; play/open/share/rename/delete), search/filter/sort, "See all", missing-file detection (`fileMissing`), history restored from SQLite after restart.
12. **Details page:** metadata, codecs, size, dates, status, location, chapter list + embed/verify status.
13. **Settings:** theme, default format, preferred quality/audio, concurrency, bandwidth, filenames, auto-clean, folder name, clipboard, notifications, battery-optimization shortcut, engine status, update yt-dlp (stable/nightly), advanced yt-dlp args, clean temp, storage, about.
14. **Background:** foreground service (`dataSync`) with notification keeps the process alive while jobs run; started/stopped by the engine; text updates with progress.
15. **Security:** URL scheme/credential/private-host checks, no arbitrary file paths exposed (only MediaStore URIs), blocked yt-dlp flags (`--exec`, config, paths, output…), safe filenames, JSON-only internal data.
16. **Responsive:** <600 phone (bottom nav 64, sheet 600); 600–1023 tablet (72 rail, table without codec/rate); ≥1024 desktop-class (232 sidebar / 72 rail <1280, 380 source column, 64 header).

## Pre-implementation verification (what was actually checked)
| Item | Result |
|---|---|
| Library / packaging | `io.github.junkfood02.youtubedl-android:library` + `:ffmpeg` v0.18.1 on Maven Central (README, fetched). Needs `extractNativeLibs`/`useLegacyPackaging` → handled by `withPullrEngine` plugin. |
| ABIs | Library supports arm64-v8a, armeabi-v7a, x86, x86_64. App ships **arm64-v8a + armeabi-v7a** (`expo-build-properties.buildArchs`); x86 emulators unsupported. |
| Runtime deps | Python + yt-dlp bundled in the AAR; FFmpeg libs unpacked at `FFmpeg.init()`. No external install. |
| Executable permissions | FFmpeg exe is shipped as native lib `libffmpeg.so` in `nativeLibraryDir` (exec allowed on Android 10+); shared libs via `LD_LIBRARY_PATH`. **Path assumption not verified on a device.** |
| Background execution | Foreground service type `dataSync` (permissions declared). Android 15 limits dataSync FGS to ~6 h per 24 h. Battery optimization may still stop it; Settings has a shortcut. |
| Extractors | yt-dlp lazy-extractor build; updatable at runtime. |
| Licensing | GPL-3.0 library ⇒ see `NOTICE.md`. |

## Known limitations (honest list)
- **YouTube JS runtime:** current yt-dlp wants an external JS runtime (deno/node/quickjs) for full YouTube support. Android has none bundled. Seal (same library) reports "No supported JavaScript runtime" errors in 2026. Expect missing formats or failures on some YouTube videos. Mitigations: update yt-dlp; try `--extractor-args youtube:player_client=android_vr` (Settings → Advanced). A bundled QuickJS runtime is a possible future task.
- **Not compiled/run:** Kotlin module, config plugin, Expo SQLite wiring, UI on device. Library API assumptions (3-arg progress callback, `UpdateChannel`, `destroyProcessById`) come from README/Seal usage and must be confirmed by the first build.
- **Bundled Python version vs newest yt-dlp:** the README says Python 3.8; recent yt-dlp may need newer Python. If "Update yt-dlp" breaks extraction, pin an older channel or newer library version (`-PyoutubedlAndroid=x.y.z`).
- No ffprobe binary: verification uses FFmpeg output parsing.
- MKV chapters use FFmpeg's Matroska muxer (MKVToolNix is not available on Android).
- `expo-sharing` incoming-share is marked experimental by Expo in SDK 58; behaviour on real devices unverified.
- Android 9 and older unsupported (minSdk 29 for MediaStore). Google Play distribution not possible (policy).
- Custom save folders outside Movies/Music (SAF folder picker) were dropped in v2.0.0 in favour of MediaStore.
- Optional JSON sidecar backup of chapters not implemented (chapters live in SQLite + embedded in the file).
- iOS/web not built.

## Testing done (v2.0.0)
- `npm test` ✔: logic tests (formats, chapters, URL checks, error mapping, filenames, settings validation, extra-arg parsing) and engine integration with **real FFmpeg + real SQLite**: MP4 job → chapters verified incl. QuickTime chapter-track atoms; MKV job → native chapters verified; audio job (no chapters); history restored by a fresh engine instance from the same SQLite file; rename, delete, pause/resume/cancel, foreground keep-alive start/stop.
- Syntax + import/export check of all app files ✔.
- NOT done: compile Kotlin, APK build, device run, UI pixel compare, real yt-dlp downloads.

## Build log
### v2.2.0 — comment chapters + download resilience
- Chapters now also read from YouTube comments (pinned/uploader first, >=3 increasing timestamps, `0:00` required unless pinned/uploader). Best-effort second yt-dlp call with `--write-comments` only when metadata+description have no chapters. `chapters.source` = metadata|description|comment.
- Extract fallback: default client -> `youtube:player_client=android_vr` -> auto `update('stable')` once -> retry. Chosen client stored on job (`clientArgs`) so format ids match at download.
- Download fallback plans: original selector -> generic height-based selector (MKV) -> generic + android_vr -> auto-update + retry. Final error keeps technical `error.detail` (shown on Details page + toast).
- Tests added (`npm test`): comment parsing, comment-chapter e2e, fallback e2e, detail kept. NOT verified on a device.

### v2.5.7 (build 21)
- Kotlin `probeSize` (HttpURLConnection Range 0-0) preferred over fetch. `sizeInfo` last resort = tbr x duration flagged "~" (user complained about n/a). fmtPair: each value own unit. Removed WxH from OptionRow sub (duplicate of label).

### v2.5.6 (build 20)
- resolveSizes validates probes (duplicates / implausible vs tbr x duration discarded). onProgress: `expected` streams from needsMerge, parts corrected from yt-dlp non-"~" figure, total null if unknown. `fmtPair` same-unit display. Reported bug: all resolutions same size + wrong % (likely bogus equal part sizes).

### v2.5.5 (build 19)
- resolveSizes probes only listed format ids (<=~12), 12s timeout, 3 attempts (range GET w/ headers, w/o, HEAD). sizeInfo falls back to filesize_approx (marked "~", `fmtOpt`). Still no tbr estimates.
- UI sorts video low->high; AppContext default = prefs.lastHeight (nearest not above) else highest; `setSelectedId` wrapper stores lastKind/lastHeight in prefs.

### v2.5.4 (build 18)
- Options: `resolution` (WxH), `formatId`, `audioFormatId`. Details: REMAINING metric, Actual resolution from `job.media` (ffmpeg probe of final file); DoneCard chip uses actual height.
- Policy kept: NO estimated sizes (user rule overrides the prompt's bitrate fallback). Tests added for exact/clen/approx/null sizes.

### v2.5.3 (build 17)
- Real sizes only: `resolveSizes` (Range 0-0 -> Content-Range / HEAD) at analyze; `sizeInfo` no estimates; fmtEst = fmtBytes.
- Chapter failure cause: libffmpeg.so needs libexpat.so.1 from python package; `ffmpegLibPath` now adds every `*/usr/lib` dir under youtubedl-android.
- Notification: no BigContentView (no chevron); status icon PNG = rounded square w/ arrow cut-out (shows beside app name).

### v2.5.2 (build 16)
- formats.js: `sizeInfo` -> exact (filesize or YouTube `clen=` in URL) vs estimate; `sizeExact` on options; `parts` only exact. Estimate (tbr x dur) was ~2x too big (5.9 GB vs real 2.87 GB). onProgress uses fixed total = sum(parts) when all exact.
- fmtBytes now decimal (1000).
- Status-bar icon = fully transparent PNG (Android requires a small icon; user wants none).
- embedChapters: sanitise chapters vs probed duration, 2 mp4 attempts, stderr tail in message.

### v2.5.1 (build 15)
- Notification: custom RemoteViews layout `res/layout/pullr_notif.xml` (thumb left) via `NotifViews`, DecoratedCustomViewStyle; status icon PNGs `drawable-*/ic_stat_pullr.png` (rounded square, arrow cut out).
- onProgress: total = finished + current stream + planned later streams; ETA = remaining / smoothed speed.
- embedChapters: free-space check (needs ~size+5%), same-count verify tolerated. User's ffprobe showed NO chapter track at all (encoder Lavf61.7.100 = merge output) -> embed step was skipped/failed (likely no canonical, or space). Ask for Details > chapters status.
- Settings: `Small` pill button (36px).

### v2.5.0 (build 14)
- Chapters: Kotlin `hasQuickTimeChapterTrack` now walks MP4 boxes (moov: tref/chap + gmhd). ffmpeg `-f mp4` writes both chpl + QuickTime text track (verified with real ffmpeg 6.1). If chapters readable but QT track unconfirmed -> keep file, status `partial` (no longer discards chapters).
- `formats.js`: size estimate = tbr (or vbr+abr) x duration when filesize/approx missing.
- Cards: ActiveCard title 1 line; DoneCard title 2 lines.
- Progress: caps 99 while downloading, 100 on last stream; status `merging`/`embedding` at 100.
- In-app `ConfirmHost` (`confirm()` in AppContext) replaces Alert. Tapping a done card opens `Intent.createChooser` (Open with).
- Save location: settings `saveTreeUri/saveLabel/locationAsked`; first-run `LocationPrompt`; Kotlin `publishToTree` (DocumentsContract); mediaRename/mediaDelete handle document URIs; job has `location`. Falls back to MediaStore if tree fails.
- Notifications: `startKeepAlive(..., thumb)` large icon; native `notifyEvent` (BigPicture) for complete/failed; `ic_stat_pullr` vector small icon; expo-notifications plugin icon/colour.
- New icon assets (SVG rendered with Chromium). Settings page rewritten; About shows current version only.
- UNCOMPILED: new Kotlin (ThumbLoader, notifyEvent, publishToTree, QT check). If Gradle fails, look there first.

### v2.4.2 — regression fix
- android_vr-ONLY first plan (v2.4.0) = 1 resolution + downloads not starting. Plans are `default,android_vr` then `android_vr`; thin (<2 video) result retries next client. Do NOT put android_vr alone first again.
- Bottom sheets: backdrop Pressable is a SIBLING (absoluteFill), sheet is a plain View, so ScrollView scrolls.

### v2.4.1 — merge-failure fix
- 98% failure = yt-dlp merge/remux step. `salvage()` reuses finished `media.<ext>` or merges finished `media.f*.ext` streams with own ffmpeg (`-c copy`, mp4 then mkv). Plan switches no longer wipe tmpDir. Retry keeps progress if partial files exist. Verify step non-fatal for files >1 MB. Merge jobs need 2.2x est free space.

### v2.4.0 — notifications, card/details redesign, chapters sheet
- Native: `PullrKeepAliveService` now shows title + progress bar + "42% · speed · size · ETA" (`startKeepAlive(title,text,progress)`); tap opens app. UNCOMPILED Kotlin: if EAS fails at gradle, check this file first.
- JS: `engine.onJobEvent` -> completed/failed notifications on channel `pullr_events`; POST_NOTIFICATIONS requested at start; tap opens `/details/<id>`.
- Active cards: round pause/resume/retry button, long-press = old 3-dot menu. Details page rebuilt. ChaptersSheet (scrolls) + "Show all N chapters" button.
- Analyze: android_vr client first (no JS player work), then default+android_vr.

### v2.3.0 — manual comment chapters, faster analyze, download watchdog
- RULE: every code change bumps version in `src/version.js` (APP_VERSION/BUILD/RELEASE_NOTES), `app.json`, `package.json`. Settings > About shows version + what's new.
- Comment chapters are MANUAL: `commentsAvailable` only when description/metadata has no chapters (or to change a pick). Engine: `commentCandidates(url)` (top ~100 comments with >=2 timestamps) + `useCommentChapters(url, id|null)`. UI: `CommentChaptersCard` + `CommentPicker`. No comment fetch at analyze.
- Analyze speed: removed comment fetch, `--extractor-retries 1`, YouTube client union `default,android_vr`, oEmbed thumbnail+title shown while yt-dlp runs.
- Download: stall watchdog (150s no output -> kill -> next fallback plan), own speed calc when yt-dlp prints Unknown, `ev.progress` fallback, `error.log` (last 14 yt-dlp lines) shown on Details with Copy.
- UI: "Ready" source card removed (X on thumbnail = new link), quality rows show video thumbnail + format chip before chapters badge, cards show live speed.

### v2.2.1 — build fix + UI polish
- package.json now lists ALL SDK 58 deps (versions from expo bundledNativeModules) + `.npmrc legacy-peer-deps=true` + lockfile; app.json has `owner` + `extra.eas.projectId`. Verified: clean `npm install`, `expo config --type introspect` loads all plugins.
- UI: buttons capped at 48px (15px text), chips 24px, smaller headings/titles, constant-border option rows, chapter list rebuilt as timeline (fixed 62px tabular timestamp column, 2-line titles), tighter header/footer spacing.

### v2.1.0 — build 9 (SDK 58 + real Kotlin error)
- REAL Kotlin error (first time the `e:` lines were visible): `Unresolved reference 'Coroutine'` (+ cascaded `withContext` errors). Fixed by removing the `Coroutine {}` helper and using the documented Expo `AsyncFunction { args..., promise: Promise -> }` with a module `CoroutineScope(Dispatchers.IO)`.
- Project was SDK 54 while the user's Expo Go and latest SDK are **58**; user ran `npm install expo@^58` on top of SDK 54 pins -> mixed versions -> blue screen in Expo Go and `Unable to resolve "react-native/asset-registry"`. Fix: package.json now lists only `expo ^58` (+font+babel core); all Expo packages are installed with one `npx expo install ...` (official path: `npx expo install expo@^58.0.0 --fix`).
- SDK 58 changes handled: R8 now ON for release by default -> set `enableMinifyInReleaseBuilds:false` (reflection/Jackson in yt-dlp lib); `expo-file-system/legacy` still available; splash via `expo-splash-screen` plugin; removed `newArchEnabled`; third-party `expo-share-intent` (compat with SDK 58 unknown) replaced by official `expo-sharing`; `expo-dev-client` stays removed.
- `eas.json`: `cli.appVersionSource = remote`.
- Verified: syntax, imports, `npm test` (real ffmpeg + SQLite). NOT verified: Kotlin compile, device run, `expo-sharing` incoming-share behaviour on a device.

### v2.0.4 — build 8 (full pre-flight review instead of fixing one error at a time)
- Verified against sources: library call shape `execute(request, processId, callback: (Float, Long, String))` (current sample app) and Expo `AsyncFunction(..) Coroutine {}` syntax (Expo docs). README Java snippet for the library is outdated (2-arg callback).
- `update` now uses reflection for `UpdateChannel` (no compile-time dependency on its type layout).
- Config plugin: `expo/config-plugins` import; `pickFirsts` for `libc++_shared.so`, `META-INF/versions/9/OSGI-INF/MANIFEST.MF`, `*.kotlin_module` (typical duplicate-merge failures).
- Removed `expo-dev-client` (not needed for the standalone preview APK; removes dev launcher + extra compile). `npm start` is plain `expo start`.
- Whole Kotlin file reviewed line by line; still NOT compiled (no Android SDK in sandbox).
- NOTE: package.json changed -> run `npm install` locally and commit `package-lock.json` before `eas build` (EAS installs from the lockfile).
- EAS error "Service Unavailable / GraphQL request failed" = Expo backend outage, retry later (status.expo.dev).

### v2.0.3 — build 7
- EAS: JS bundle OK; Gradle failed at `:pullr-engine:compileReleaseKotlin` (first real Kotlin compile; the pasted log showed only expo-dev-menu warnings, not the `e:` lines).
- Pre-emptive fixes: service uses framework `Notification.Builder` (no androidx dependency); zero-arg `Coroutine {}` form; removed API-level branches (minSdk 29). Still unconfirmed: library API assumptions. Need the `e: file:///...PullrEngineModule.kt:LINE:COL` lines if it fails again.

### v2.0.2 — build 6
- Added `babel-preset-expo` to devDependencies (Metro failed: Cannot find module 'babel-preset-expo' after user replaced project files but kept stale node_modules/package-lock). Setup guide: clean reinstall command.

### v2.0.1 — build 5
- `.gitignore`: `android`/`ios` -> `/android`/`/ios`. The old pattern excluded `modules/pullr-engine/android` (Kotlin module) from the EAS upload.
- EAS preview build #1 of v2.0.0 failed in "Bundle JavaScript" (cause not yet known; need Metro error from `npx expo export --platform android`).

### v2.0.0 — build 4 (standalone architecture)
- Removed `server/` and every server/API/SaveFolder-picker trace. App is standalone.
- Added Expo native module (Kotlin): yt-dlp+FFmpeg via youtubedl-android, MediaStore publish/rename/delete/open/share, storage stats, foreground service, MP4 chapter-atom check.
- Added `src/engine` (local queue/pipeline/chapters/persistence), SQLite via expo-sqlite, `withPullrEngine` config plugin, minSdk 29, arm64+armv7 only.
- Rewrote AppContext, Settings, file actions, player; Downloads/Details/Home adapted.
- Tests: `tests/run.mjs` (real FFmpeg + SQLite). Docs rewritten: `SETUP_GUIDE.md`, `NOTICE.md`, this file.
### v1.1.1 / v1.1.0 / v1.0.0 (superseded)
- Server-based design with Express + SQLite + yt-dlp on a PC. Replaced entirely by v2.0.0.

## v2.6.0 (build 22) – UI redesign only
- Graphite Emerald design: Space Grotesk display font (`T weight="display"`), radii 12/18/24, floating pill BottomNav, new Glyph/LogoTile (View-drawn), new icon assets (icon, adaptive fg/bg/mono, splash, notification + ic_stat_pullr).
- Ui.jsx new primitives: Glyph, LogoTile, SquareBtn, ScreenHeader, Sheet, Segmented, Section, ListRow, OptionPick, Toggle.
- Home phone: paste card + platform chips + tiles + Downloading list; analyzing stepper; error with "Things to try"; FoundPhone = chapters step BEFORE quality (comment picker when no description chapters), Continue opens QualitySheet ("Download video as", Music/Video).
- Downloads: storage summary, All/Video/Audio/Downloading tabs, sheet menus/rename. Details: SquareBtn header, play circle.
- Settings: picker sheets; new routes about, licenses, license/[id], legal, privacy (data in src/lib/licenses.js).
- Engine/merge/download code untouched.

## v2.6.1 (build 23)
- resolveSizes: one 2-attempt pass in parallel, 3.5 s overall deadline (native probe timeouts 3.5 s); late/missing sizes fall back to "~" estimate from sizeInfo.
- QualitySheet rewritten to design (PickRowSimple, quick picks Fast/High quality, More formats toggle).
- Downloads: storage bar (video emerald + audio magenta), underline tabs, ActiveCard/DoneCard per design.

## v2.6.2 (build 24)
- formats.js: `res` = min(w,h), label `${res}p`; `fmtRes(w,h)` in lib/format.js used for done cards/details.
- onProgress: `job.totalLocked`; total set once when all stream sizes are exact (yt-dlp non-"~"), never changed; null before. Creation total only when opt.sizeExact.
- Sheets: only top border; ChaptersSheet uses shared Sheet (numbered rows, chips).

## v2.6.3 (build 25)
- DownloadCards.jsx restored to v2.5.7 layout (user rejected design cards); DoneCard chips quality/size/duration inline, uses fmtRes.
- QualitySheet rows use Inter semibold, 22px check. ChapterTimeline dots numbered; ChaptersSheet uses it.

## v2.6.4 (build 26)
- createDownload: background probe (12 s/stream) of selected streams with unknown size -> job.parts/total (merged into existing parts, skipped once totalLocked). probeAttempt() hoisted out of resolveSizes.
- fmtEta shows "Xm Ys left"; card shows "Calculating time…" until eta known.

## v2.6.5 (build 27)
- `resOf(f,h)` in formats.js (width -> resolution string -> format_note -> height); `jobRes(job)` in lib/format.js (media dims > "WxH" > label) used by done card and Details; Details resolution line shows only "1080p".

## v2.6.6 (build 28)
- onProgress: stream idx matched by reported size to planned parts (rt.done/rt.cur) so audio-first order cannot corrupt total/downloaded.
- fmtPair: <1 MB shown as "0.01 MB" when total >= 1 MB. Probe deadline 6 s.

## v2.6.7 (build 29)
- fmtPair: <1 MB downloaded shows "1 MB". Card total: job.total, else job.estSize (job.estExact false -> "~") so it matches the modal.

## v2.6.8 (build 30)
- Fix: card total showed audio size (16 MB) instead of video+audio (~2 GB). Stream slot now taken from format id in yt-dlp Destination name (`media.f137.mp4`, via `streamSlot`), not download order. `totalPlausible` rejects a summed total < 30% of the sheet estimate (never locked, never shown).
