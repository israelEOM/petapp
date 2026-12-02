// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Rive files (assets/rive/*.riv) are bundled like images and loaded with require().
config.resolver.assetExts.push('riv');

module.exports = config;
