import React from 'react';
import { InfoPage, InfoCards } from '../src/components/InfoPage';

const ITEMS = [
  [
    "Use responsibly",
    "Only download content you own, that is in the public domain, or that you have permission to download. You are responsible for following the terms of the sites you use and the copyright laws where you live."
  ],
  [
    "No DRM circumvention",
    "Pullr does not remove or bypass DRM. Protected streams cannot be downloaded."
  ],
  [
    "Distribution",
    "Pullr includes GPL-3.0 licensed components. If you share the APK, you must also offer the source code under GPL-3.0 compatible terms. Google Play does not allow apps that download YouTube content, so distribute the APK directly."
  ],
  [
    "No warranty",
    "The app is provided as is, without warranty of any kind."
  ]
];

export default function Legal() {
  return (
    <InfoPage title="Legal notice">
      <InfoCards icon="file-text" title="Use responsibly" sub="Please read before downloading" items={ITEMS} />
    </InfoPage>
  );
}
