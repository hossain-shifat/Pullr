// Official expo-sharing: shares arrive as a deep link with host "expo-sharing". Send it to Home; the app reads the payload with useIncomingShare().
export function redirectSystemPath({ path }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/';
    return path;
  } catch {
    return '/';
  }
}
