// Metro = the React Native bundler. Expo's default config already supports monorepos;
// we add one rule: shared packages (packages/mobile-ui) must use THIS app's copy
// of React / React Native. Two copies of React Native in one app crash at runtime.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const SINGLETONS = [
  'react',
  'react-native',
  'react-native-webview',
  'react-native-safe-area-context',
  'react-i18next',
  'i18next',
  '@expo/vector-icons',
];
const appPackageJson = path.join(__dirname, 'package.json');
const defaultResolve = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isSingleton = SINGLETONS.some((name) => moduleName === name || moduleName.startsWith(`${name}/`));
  if (isSingleton) {
    // Resolve as if the import came from the app itself.
    return context.resolveRequest({ ...context, originModulePath: appPackageJson }, moduleName, platform);
  }
  return defaultResolve ? defaultResolve(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
