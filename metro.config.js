const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Firebase 11 breaks with Expo SDK 53's package exports: the app loads two
// copies of firebase/auth and crashes with "Component auth has not been
// registered yet".
config.resolver.unstable_enablePackageExports = false;
config.resolver.sourceExts.push('cjs');

module.exports = config;
