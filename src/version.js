// Single source of truth for the in-app version. Bump on EVERY code change (also app.json + package.json).
export const APP_VERSION = '2.7.10';
export const BUILD = 41;
export const RELEASE_NOTES = [
  { version: '2.7.10', notes: [
    'Fixed: downloaded size is now the real number of bytes on disk, so it can no longer show a wrong tiny value like 0.14 MB.',
    'Sizes are shown cleanly: KB below 1 MB, MB with one decimal, GB with two decimals (1.12 GB). Time left reads 1h 5m, never 1.1h.',
    'Details page: neumorphic tiles for downloaded, remaining, speed and time left. Remaining now shows an estimate instead of a dash while the exact total is unknown.',
  ] },
  { version: '2.7.9', notes: [
    'Fixed: downloaded size no longer sticks at "1 MB". It shows the real amount (for example 0.34 MB, 61 MB, 1.2 GB).',
    'Downloads page: swipe left and right between All, Video, Audio and Downloading. The tab line follows your finger.',
    'Download details page redesigned: aligned stat grid (downloaded, remaining, speed, time left) and clean file and source sections.',
  ] },
  { version: '2.7.8', notes: [
    'Notification: size on one line, speed and time left on the next, so nothing wraps mid-line. Long titles show on two lines. Percent sits closer to the bar.',
  ] },
  { version: '2.7.7', notes: [
    'New app icon: a P with a pull arrow, deep forest plate with a lime mark.',
    'Download notification: neumorphic panel (light and dark follow the phone), downloaded size / total size, speed, time left, and the percent beside the progress bar.',
    'Notification status icon is now the Pullr mark. Downloads page is unchanged.',
  ] },
  { version: '2.7.6', notes: [
    'Player: volume swipe on the left, brightness swipe on the right.',
    'Player: seek bar is sliced by chapter, and the current chapter name sits in a rounded pill above the seek bar on the left.',
  ] },
  { version: '2.7.5', notes: [
    'Player: the right-side swipe now changes the phone\'s real media volume, and the volume buttons show on the same bar.',
  ] },
  { version: '2.7.4', notes: [
    'Player: brightness (left) and volume (right) bars appear only while you swipe, then fade. No dark overlay behind the controls.',
    'Player: resumes where you stopped, pinch to switch Fit / Fill, tap the end time to show time remaining.',
  ] },
  { version: '2.7.3', notes: [
    'Player rebuilt to the approved Foresty design: top bar, brightness and volume sliders either side, play cluster with chapter skip, seek bar with times, bottom control rows.',
  ] },
  { version: '2.7.2', notes: [
    'Downloading: the downloaded size now keeps growing (1 MB, 2 MB … 1 GB, 1.1 GB). It uses yt-dlp\'s real stream size and never goes backwards, also when a progress line cannot be read.',
  ] },
  { version: '2.7.1', notes: [
    'Downloading: time left now always shows a real value (estimated from the planned size or from progress).',
    'Downloading card: speed shown once, time left on its own line.',
    'Player: full-width seek bar, times above it with the current chapter name, full title, aligned controls, chapter list with frame previews.',
    'Notification: plain status glyph before the app name, thumbnail on the left, thicker progress bar.',
    'Home: failed cards now retry instead of pausing.',
    'Advanced arguments: quick-add list limited to options that cannot clash with the download engine.',
  ] },
  { version: '2.7.0', notes: [
    'New Foresty look: neumorphic dark and light themes, floating navbar, motion, Plus Jakarta Sans.',
    'Downloads: new cards with size, speed, time left, resolution and length. Quality sheet has Video and Audio tabs.',
    'New in-app player with gestures, chapters and landscape mode. Downloaded videos open in the app; Play with… opens another app.',
  ] },
  { version: '2.6.8', notes: [
    'Downloading card: total is the real video size (video + audio). Audio-only size can no longer replace it when audio downloads first.',
  ] },
  { version: '2.6.7', notes: [
    'Downloading card: downloaded amount under 1 MB shows "1 MB" (no 0.01 MB).',
    'Downloading card: total matches the quality sheet from the start ("~" only while it is still an estimate), then switches once to the real size.',
  ] },
  { version: '2.6.6', notes: [
    'Downloading card: downloaded amount never shows KB next to an MB/GB total (0.01 MB / 16 MB).',
    'Progress: each stream is matched to its planned size, so audio-before-video downloads no longer mix up the total or percent.',
    'Analyze waits up to 6 s for real sizes so more options show exact sizes.',
  ] },
  { version: '2.6.5', notes: [
    'Resolution shown as the real class (1080p) everywhere, also for older downloads and Details; falls back to format hints when width is missing.',
  ] },
  { version: '2.6.4', notes: [
    'Downloading card: total size is looked up in the background as soon as the download is queued, so "downloaded / total" and time left show early.',
    'Time left now shows minutes and seconds.',
  ] },
  { version: '2.6.3', notes: [
    'Downloads: previous card layouts restored; done card is shorter (quality, size, duration inline).',
    'Quality sheet: standard font, smaller check circle.',
    'Chapters preview: timeline with numbered dots and times.',
  ] },
  { version: '2.6.2', notes: [
    'Resolution is the real class everywhere: 1920x1080 shows 1080p (short side), also for vertical videos.',
    'Downloading: total size is static. It is shown once the real size of every stream is known and never changes; until then only the downloaded amount shows.',
    'Sheets: no side or bottom border. Chapters preview redesigned.',
  ] },
  { version: '2.6.1', notes: [
    'Analyze is faster: size lookup limited to 3.5 s, anything unanswered shows a "~" estimate instead of waiting.',
    'Download sheet matches the design: Music / Video quick picks, More formats > All.',
    'Downloads page matches the design: storage bar, underline tabs, new downloading and downloaded cards.',
  ] },
  { version: '2.6.0', notes: [
    'New design: Graphite Emerald look, Space Grotesk headings, floating bottom navigation.',
    'New app icon and status-bar glyph.',
    'Chapters step now comes before quality when the description has none (choose from comments).',
    'Quality sheet: Music / Video groups. Settings with picker sheets; new About, licenses, legal and privacy pages.',
    'UI only: download, merge and chapter code unchanged.',
  ] },
  { version: '2.5.7', notes: [
    'Quality list: resolution shown once (no duplicate 256x144 line).',
    'Sizes: native size probe added; if no real size exists a "~" estimate is shown instead of n/a.',
    'Downloading: downloaded shows MB until it reaches 1000 MB, then GB.',
  ] },
  { version: '2.5.6', notes: [
    'Sizes: probed sizes are validated (identical or implausible values are discarded, never shown).',
    'Downloading: planned sizes are corrected from yt-dlp\'s real stream size; percentage counts all streams; downloaded and total use the same unit (e.g. 1.12 / 2.87 GB).',
  ] },
  { version: '2.5.5', notes: [
    'Sizes: only the listed streams are probed (faster, more reliable), 3 attempts each; extractor approximation shown with "~" if the server gives nothing.',
    'Quality list sorted low to high; the highest is selected by default and your last choice is remembered.',
  ] },
  { version: '2.5.4', notes: [
    'Quality list shows the real resolution (e.g. 1920x1080), codec and fps.',
    'Downloading: expected total stays fixed; downloaded grows, remaining shrinks.',
    'Completed downloads show the verified resolution and codecs read from the final file.',
  ] },
  { version: '2.5.3', notes: [
    'Sizes: real size of every resolution is fetched while analysing; no estimates anywhere (unknown shows "Size n/a").',
    'Chapters: ffmpeg now finds all its libraries (fixes "libexpat.so.1 not found").',
    'Notification: app icon beside the app name in the header, thumbnail on the left, no expand arrow; status bar uses the app mark.',
  ] },
  { version: '2.5.2', notes: [
    'Sizes: exact size from the stream itself (YouTube clen / filesize); the same number in the quality list, while downloading and after. Estimates only marked with "~".',
    'Notification: no app icon in the status bar; thumbnail only.',
    'Chapters: sanitised before embedding, 2 attempts, real error shown when it fails.',
    'Sizes shown in decimal GB/MB like Android Files.',
  ] },
  { version: '2.5.1', notes: [
    'Notifications: video thumbnail on the left (no logo); status-bar icon is now the app mark in a rounded square.',
    'Download size and time left are computed from real stream sizes and a smoothed speed.',
    'Chapters: free-space check before embedding, tolerant verification, clear failure reason.',
    'Settings buttons redesigned: consistent size and alignment.',
  ] },
  { version: '2.5.0', notes: [
    'Chapters: stronger MP4 QuickTime chapter-track check; readable chapters are kept even if the QuickTime check fails.',
    'Quality list: size is estimated from bitrate x duration when the site gives none (no more "Size n/a").',
    'Cards: downloading card title on 1 line (percent, speed, size, time left kept); downloaded cards show 2 lines.',
    'Notifications use the video thumbnail; new Pullr icon and notification icon.',
    'Settings reorganised and aligned; shows current version only.',
    'Delete/remove confirmation is now an in-app dialog.',
    'Download reaches 100% first, then shows Merging.',
    'Save location: asked once on first launch, shown and changeable in Settings.',
    'Tapping a downloaded video opens the Android "Open with" app chooser.',
  ] },
  { version: '2.4.2', notes: [
    'Fix: v2.4.0/2.4.1 regression - only one resolution and downloads not starting (android_vr-only client). Back to the full multi-client extraction.',
    'Fix: chapter / quality / comment sheets now scroll (sheet no longer wrapped in a touchable).',
    'Single-resolution results trigger one automatic retry with another client.',
  ] },
  { version: '2.4.1', notes: [
    'Fix: download failing at ~98% (merge step). Finished streams are now kept and merged by Pullr itself (MP4, then MKV) instead of re-downloading.',
    'Retry / resume continues from the finished files, not from 0%.',
    'Output check no longer fails a good file; early free-space check for merged videos.',
  ] },
  { version: '2.4.0', notes: [
    'Chapters: "Show all N chapters" button; chapter sheet now scrolls.',
    'Downloads: pause / resume / retry button on active cards, long-press for the menu, tidy percent / speed / size / ETA layout.',
    'Details page redesigned: live speed, downloaded / total size, time left, actions.',
    'Notifications: live download card with progress bar, plus complete and failed alerts (permission now requested).',
    'Faster analyze: fast YouTube client first.',
  ] },
  { version: '2.3.0', notes: [
    'Chapters: manual "Choose from comments" picker (only when the description has no chapters). No more auto-grabbing.',
    'Home: removed the "Ready" link card; thumbnail preview while analyzing for faster perceived loading.',
    'Quality list: video thumbnail preview, format badge before the chapter badge.',
    'Download cards show live speed; stall watchdog; diagnostic log on failed downloads.',
    'Faster extraction: no comment fetching at analyze time, multi-client YouTube extraction.',
  ] },
  { version: '2.2.1', notes: ['Fixed build config (full dependency list).', 'UI polish: smaller buttons, spacing, chapter timeline.'] },
  { version: '2.2.0', notes: ['Chapters from comments (auto).', 'Download fallbacks, auto yt-dlp update, error details.'] },
];
