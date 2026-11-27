import { requireNativeModule } from 'expo-modules-core';

// Null when the build does not contain the native module (Expo Go, web, old APK).
let native = null;
try {
  native = requireNativeModule('PullrEngine');
} catch {
  native = null;
}

export const nativeAvailable = !!native;
export default native;
