// expo-share-intent: keep the shared payload from triggering a bogus route; the app reads it via the provider.
export function redirectSystemPath({ path }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/';
    return path;
  } catch {
    return '/';
  }
}
