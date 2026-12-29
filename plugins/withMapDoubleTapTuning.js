const { withDangerousMod } = require('@expo/config-plugins');
const {
  applyReactNativeMapsPatch,
} = require('../scripts/patch_react_native_maps');

// prebuild 시 react-native-maps 네이티브 더블탭 튜닝 패치를 보장하는 Expo Config Plugin
const withMapDoubleTapTuning = (config) => {
  config = withDangerousMod(config, [
    'ios',
    (modConfig) => {
      applyReactNativeMapsPatch(modConfig.modRequest.projectRoot);
      return modConfig;
    },
  ]);

  config = withDangerousMod(config, [
    'android',
    (modConfig) => {
      applyReactNativeMapsPatch(modConfig.modRequest.projectRoot);
      return modConfig;
    },
  ]);

  return config;
};

module.exports = withMapDoubleTapTuning;
