const googleSignInPlugin = '@react-native-google-signin/google-signin';
const webrtcPlugin = '@config-plugins/react-native-webrtc';

module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const googleMapsApiKey = (
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();
  const plugins = (config.plugins ?? []).filter((plugin) =>
    ![googleSignInPlugin, webrtcPlugin].includes(Array.isArray(plugin) ? plugin[0] : plugin)
  );

  plugins.push([
    webrtcPlugin,
    {
      cameraPermission: 'Allow Cherry to use your camera for private video calls.',
      microphonePermission: 'Allow Cherry to use your microphone for private calls.',
    },
  ]);

  // The Android native module autolinks. iOS additionally needs its reversed
  // client ID registered as a URL scheme; only add that plugin when configured.
  if (iosClientId) {
    const iosClientIdWithoutSuffix = iosClientId.replace(/\.apps\.googleusercontent\.com$/, '');
    plugins.push([
      googleSignInPlugin,
      { iosUrlScheme: `com.googleusercontent.apps.${iosClientIdWithoutSuffix}` },
    ]);
  }

  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim() || config.android?.googleServicesFile;
  const nextAndroidBase = {
    ...config.android,
    ...(googleServicesFile ? { googleServicesFile } : {}),
  };

  const nextAndroid = googleMapsApiKey
    ? {
        ...nextAndroidBase,
        config: {
          ...(nextAndroidBase?.config ?? {}),
          googleMaps: {
            ...(nextAndroidBase?.config?.googleMaps ?? {}),
            apiKey: googleMapsApiKey,
          },
        },
      }
    : nextAndroidBase;

  const nextIos = googleMapsApiKey
    ? {
        ...config.ios,
        config: {
          ...(config.ios?.config ?? {}),
          googleMapsApiKey,
        },
      }
    : config.ios;

  return { ...config, android: nextAndroid, ios: nextIos, plugins };
};
