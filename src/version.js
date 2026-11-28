// Single source of truth for the in-app version. Bump on EVERY code change (also app.json + package.json).
export const APP_VERSION = '2.4.2';
export const BUILD = 13;
export const RELEASE_NOTES = [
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
