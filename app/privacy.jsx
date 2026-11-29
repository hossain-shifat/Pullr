import React from 'react';
import { InfoPage, P, H } from '../src/components/InfoPage';
export default function Privacy() {
  return (
    <InfoPage title="Privacy policy">
      <H>Nothing leaves your device</H>
      <P>Pullr has no account, no analytics and no tracking. Your download history and settings are stored only on this device.</P>
      <H>What the app contacts</H>
      <P>When you analyze or download a link, the app connects directly to that website to read the video details and fetch the file. When you update the engine, it downloads yt-dlp from its public release page.</P>
      <H>Clipboard</H>
      <P>If clipboard detection is on, Pullr checks once when it opens whether the clipboard holds a link. It never downloads anything automatically. You can turn this off in Settings.</P>
      <H>Storage</H>
      <P>Files are saved to the folder you choose. Temporary working files are deleted after each download.</P>
    </InfoPage>
  );
}
