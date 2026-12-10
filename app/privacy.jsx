import React from 'react';
import { InfoPage, InfoCards } from '../src/components/InfoPage';

const ITEMS = [
  [
    "On this device",
    "Pullr has no account, no analytics and no tracking. Your download history and settings are stored only on this device."
  ],
  [
    "What the app contacts",
    "When you analyze or download a link, the app connects directly to that website to read the video details and fetch the file. When you update the engine, it downloads yt-dlp from its public release page."
  ],
  [
    "Clipboard",
    "If clipboard detection is on, Pullr checks once when it opens whether the clipboard holds a link. It never downloads anything automatically. You can turn this off in Settings."
  ],
  [
    "Storage",
    "Files are saved to the folder you choose. Temporary working files are deleted after each download."
  ]
];

export default function Privacy() {
  return (
    <InfoPage title="Privacy policy">
      <InfoCards icon="shield" title="Nothing leaves your device" sub="No account, analytics or tracking" items={ITEMS} />
    </InfoPage>
  );
}
