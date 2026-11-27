// Config plugin: yt-dlp/ffmpeg native libs must be extracted to disk to be executable.
const { withGradleProperties, withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withPullrEngine(config) {
  // Expo's template reads this property into packagingOptions.jniLibs.useLegacyPackaging.
  config = withGradleProperties(config, (c) => {
    const items = c.modResults;
    const set = (key, value) => {
      const i = items.findIndex((x) => x.type === 'property' && x.key === key);
      if (i >= 0) items[i].value = value; else items.push({ type: 'property', key, value });
    };
    set('expo.useLegacyPackaging', 'true');
    return c;
  });

  // Belt and braces: also force it in app/build.gradle.
  config = withAppBuildGradle(config, (c) => {
    const marker = '// pullr: extract native libs';
    if (!c.modResults.contents.includes(marker)) {
      c.modResults.contents = c.modResults.contents.replace(
        /android\s*\{/,
        `android {\n    ${marker}\n    packagingOptions {\n        jniLibs {\n            useLegacyPackaging = true\n            pickFirsts.add('**/libc++_shared.so')\n        }\n        resources {\n            pickFirsts.add('META-INF/versions/9/OSGI-INF/MANIFEST.MF')\n            pickFirsts.add('META-INF/*.kotlin_module')\n        }\n    }`
      );
    }
    return c;
  });
  return config;
};
