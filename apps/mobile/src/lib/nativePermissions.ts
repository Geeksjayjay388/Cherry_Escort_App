import { Platform } from 'react-native';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import { Camera } from 'expo-camera';

export async function requestCallMediaPermissions(mode: 'audio' | 'video'): Promise<boolean> {
  if (Platform.OS === 'web') return true;

  const microphone = await requestRecordingPermissionsAsync();
  if (!microphone.granted) return false;

  if (mode === 'video') {
    const camera = await Camera.requestCameraPermissionsAsync();
    if (!camera.granted) return false;
  }

  return true;
}

export async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  const permission = await Camera.requestCameraPermissionsAsync();
  return permission.granted;
}
