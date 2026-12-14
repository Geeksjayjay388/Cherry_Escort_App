import { Platform } from 'react-native';
import type { ComponentType } from 'react';

type NativeWebRTCModule = typeof import('react-native-webrtc');

let nativeWebRTC: NativeWebRTCModule | null = null;

if (Platform.OS !== 'web') {
  try {
    // Expo Go does not include this native module. Catch its registration error
    // so the rest of Cherry can still start and email auth remains available.
    nativeWebRTC = require('react-native-webrtc') as NativeWebRTCModule;
  } catch {
    nativeWebRTC = null;
  }
}

export function getNativeWebRTC(): NativeWebRTCModule {
  if (!nativeWebRTC) {
    throw new Error(
      'Voice and video calls require the Cherry development build. Expo Go does not include Cherry’s native WebRTC module.'
    );
  }
  return nativeWebRTC;
}

export function getNativeRTCView(): ComponentType<any> | null {
  return nativeWebRTC?.RTCView ?? null;
}
