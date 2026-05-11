module.exports = {
  presets: ['module:@react-native/babel-preset'],
  // Reanimated plugin must be last. We keep it because react-native-vision-camera
  // pulls it in as a peer; even though we don't use frame processors directly,
  // the plugin resolves cleanly when reanimated is on the dep tree.
  plugins: ['react-native-reanimated/plugin'],
};
