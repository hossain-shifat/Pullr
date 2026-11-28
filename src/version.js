// Single source of truth for the in-app version. Bump on EVERY code change (also app.json + package.json).
export const APP_VERSION = '2.4.0';
export const BUILD = 11;
export const RELEASE_NOTES = [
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
