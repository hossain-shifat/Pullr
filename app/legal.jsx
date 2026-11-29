import React from 'react';
import { InfoPage, P, H } from '../src/components/InfoPage';
export default function Legal() {
  return (
    <InfoPage title="Legal notice">
      <H>Use responsibly</H>
      <P>Only download content you own, that is in the public domain, or that you have permission to download. You are responsible for following the terms of the sites you use and the copyright laws where you live.</P>
      <H>No DRM circumvention</H>
      <P>Pullr does not remove or bypass DRM. Protected streams cannot be downloaded.</P>
      <H>Distribution</H>
      <P>Pullr includes GPL-3.0 licensed components. If you share the APK, you must also offer the source code under GPL-3.0 compatible terms. Google Play does not allow apps that download YouTube content, so distribute the APK directly.</P>
      <H>No warranty</H>
      <P>The app is provided as is, without warranty of any kind.</P>
    </InfoPage>
  );
}
