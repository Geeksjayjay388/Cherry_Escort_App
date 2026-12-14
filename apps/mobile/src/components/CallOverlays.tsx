import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setAudioModeAsync } from 'expo-audio';
import {
  Maximize2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { CherryAvatar, triggerImpactHaptic } from './CherryUI';
import { getNativeRTCView } from '../lib/nativeWebRTC';

export function GlobalIncomingCallSheet() {
  const {
    incomingCall,
    conversations,
    acceptIncomingCall,
    declineIncomingCall,
    firebaseUser,
  } = useCherry();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!incomingCall) {
      setJoining(false);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.16, duration: 750, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [incomingCall, pulseAnim]);

  if (!incomingCall) return null;

  const conv = conversations.find((c) => c.id === incomingCall.conversationId);
  const uid = firebaseUser?.uid;
  const isProvCaller = conv && uid === conv.clientId;
  const callerPhoto = isProvCaller ? conv?.providerPhoto : conv?.clientPhoto;

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.incomingBackdrop}>
        <View style={styles.incomingCard}>
          <View style={styles.ringWrapper}>
            <Animated.View style={[styles.ringPulse, { transform: [{ scale: pulseAnim }] }]} />
            <CherryAvatar
              uri={callerPhoto}
              initials={incomingCall.callerName.slice(0, 2)}
              size={92}
              borderColor="rgba(255,255,255,0.28)"
            />
          </View>

          <Text style={styles.callEyebrow}>
            {incomingCall.mode === 'video' ? 'CHERRY VIDEO' : 'CHERRY AUDIO'}
          </Text>
          <Text style={styles.callerName}>{incomingCall.callerName}</Text>
          <Text style={styles.callSubtext}>
            {joining
              ? 'Connecting…'
              : incomingCall.mode === 'video'
              ? 'Incoming video call…'
              : 'Incoming voice call…'}
          </Text>

          <View style={styles.incomingActions}>
            <View style={styles.actionCol}>
              <Pressable
                disabled={joining}
                onPress={() => {
                  triggerImpactHaptic();
                  void declineIncomingCall();
                }}
                style={styles.declineBtn}
                accessibilityLabel="Decline call"
              >
                <PhoneOff size={24} color="#FFFFFF" />
              </Pressable>
              <Text style={styles.actionLabel}>Decline</Text>
            </View>

            <View style={styles.actionCol}>
              <Pressable
                disabled={joining}
                onPress={() => {
                  triggerImpactHaptic();
                  setJoining(true);
                  void acceptIncomingCall();
                }}
                style={styles.acceptBtn}
                accessibilityLabel="Accept call"
              >
                {incomingCall.mode === 'video' ? (
                  <Video size={24} color="#FFFFFF" />
                ) : (
                  <Phone size={24} color="#FFFFFF" />
                )}
              </Pressable>
              <Text style={styles.actionLabel}>{joining ? 'Joining…' : 'Accept'}</Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function ActiveCallOverlay() {
  const insets = useSafeAreaInsets();
  const NativeRTCView = getNativeRTCView();
  const {
    activeCall,
    firebaseUser,
    conversations,
    endActiveCall,
    upgradeActiveCallToVideo,
    localCallStream,
    remoteCallStream,
    toggleCallMute,
    toggleCallCamera,
  } = useCherry();

  const [durationSec, setDurationSec] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaker, setIsSpeaker] = useState(true);
  const [isVideoPaused, setIsVideoPaused] = useState(false);
  const [isSelfPrimary, setIsSelfPrimary] = useState(false);

  useEffect(() => {
    void setAudioModeAsync(
      activeCall
        ? {
            allowsRecording: true,
            playsInSilentMode: true,
            interruptionMode: 'doNotMix',
            shouldRouteThroughEarpiece: !isSpeaker,
          }
        : {
            allowsRecording: false,
            shouldRouteThroughEarpiece: false,
          }
    ).catch((error: unknown) => console.warn('Could not set call audio routing.', error));
  }, [activeCall?.id, isSpeaker]);

  useEffect(() => {
    if (!activeCall || activeCall.status !== 'connected') {
      setDurationSec(0);
      return;
    }
    const timer = setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeCall?.id, activeCall?.status]);

  if (!activeCall) return null;

  const uid = firebaseUser?.uid;
  const isCaller = activeCall.callerId === uid;
  const remoteName = isCaller ? activeCall.calleeName : activeCall.callerName;
  const conv = conversations.find((c) => c.id === activeCall.conversationId);
  const remotePhoto =
    conv && uid
      ? conv.clientId === uid
        ? conv.providerPhoto
        : conv.clientPhoto
      : undefined;

  const formattedClock = `${String(Math.floor(durationSec / 60)).padStart(2, '0')}:${String(
    durationSec % 60
  ).padStart(2, '0')}`;

  const localVideoTrack = localCallStream?.getVideoTracks()[0];
  const remoteVideoTrack = remoteCallStream?.getVideoTracks().find((track) => track.readyState === 'live');
  const canShowCamera =
    Boolean(NativeRTCView) &&
    activeCall.mode === 'video' &&
    Boolean(localVideoTrack?.enabled) &&
    !isVideoPaused;

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={() => void endActiveCall()}>
      <View style={styles.activeStage}>
        {/* Video stage */}
        {activeCall.mode === 'video' ? (
          <View style={StyleSheet.absoluteFill}>
            {/* Remote stage (fullscreen by default, shrinks to PiP if isSelfPrimary) */}
            <Pressable
              disabled={!isSelfPrimary}
              onPress={() => setIsSelfPrimary(false)}
              style={isSelfPrimary ? styles.pipWindow : styles.fullStage}
            >
              {NativeRTCView && remoteVideoTrack && remoteCallStream ? (
                <NativeRTCView
                  streamURL={remoteCallStream.toURL()}
                  style={StyleSheet.absoluteFill}
                  objectFit="cover"
                  zOrder={0}
                />
              ) : (
              <View style={styles.remotePlaceholder}>
                <CherryAvatar
                  uri={remotePhoto}
                  initials={remoteName.slice(0, 2)}
                  size={isSelfPrimary ? 46 : 110}
                  borderColor="rgba(255,255,255,0.25)"
                />
                {!isSelfPrimary && (
                  <>
                    <Text style={styles.stageName}>{remoteName}</Text>
                    <Text style={styles.stageStatus}>
                      {activeCall.status === 'connected' ? `Connected · ${formattedClock}` : 'Ringing…'}
                    </Text>
                  </>
                )}
              </View>
              )}
            </Pressable>

            {/* Local Self Camera PiP (tap to enlarge full-screen) */}
            <Pressable
              disabled={isSelfPrimary}
              onPress={() => setIsSelfPrimary(true)}
              style={isSelfPrimary ? styles.fullStage : styles.pipWindow}
            >
              {canShowCamera && NativeRTCView ? (
                <NativeRTCView
                  streamURL={localCallStream?.toURL()}
                  style={StyleSheet.absoluteFill}
                  objectFit="cover"
                  mirror
                  zOrder={1}
                />
              ) : (
                <View style={styles.cameraOffFill}>
                  <VideoOff size={24} color="#FFB3CA" />
                  <Text style={styles.cameraOffLabel}>
                    {isVideoPaused ? 'Paused' : 'Camera'}
                  </Text>
                </View>
              )}
              {!isSelfPrimary && (
                <>
                  <View style={styles.youTag}>
                    <Text style={styles.youTagText}>You</Text>
                  </View>
                  <View style={styles.expandTag}>
                    <Maximize2 size={12} color="#FFFFFF" />
                  </View>
                </>
              )}
            </Pressable>
          </View>
        ) : (
          /* Audio call centered identity stage */
          <View style={styles.audioCenter}>
            <View style={styles.audioGlowTop} />
            <CherryAvatar
              uri={remotePhoto}
              initials={remoteName.slice(0, 2)}
              size={128}
              borderColor="rgba(255,255,255,0.22)"
            />
            <Text style={styles.stageName}>{remoteName}</Text>
            <Text style={styles.stageStatus}>
              {activeCall.status === 'connected' ? `Connected · ${formattedClock}` : 'Calling… Ringing'}
              {isMuted ? ' · Muted' : ''}
            </Text>
          </View>
        )}

        {/* Top iOS Glass Status Bar */}
        <View style={[styles.topDock, { paddingTop: Math.max(insets.top, 14) }]}>
          <View style={styles.topGlassPill}>
            <CherryAvatar
              uri={remotePhoto}
              initials={remoteName.slice(0, 2)}
              size={34}
              borderColor="rgba(255,255,255,0.2)"
            />
            <View style={{ maxWidth: 160 }}>
              <Text style={styles.topName} numberOfLines={1}>
                {remoteName}
              </Text>
              <View style={styles.topStatusRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: activeCall.status === 'connected' ? '#34D399' : '#FFB3CA' },
                  ]}
                />
                <Text style={styles.topClock}>
                  {activeCall.status === 'connected' ? formattedClock : 'Ringing…'}
                </Text>
              </View>
            </View>
          </View>

          {activeCall.mode === 'video' && (
            <View style={styles.topRightBtns}>
              <Pressable
                onPress={() => localVideoTrack?._switchCamera()}
                style={styles.topRoundBtn}
                accessibilityLabel="Flip camera"
              >
                <SwitchCamera size={18} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={() => setIsSelfPrimary((v) => !v)}
                style={styles.topSwapBtn}
              >
                <Maximize2 size={13} color="#FFB3CA" />
                <Text style={styles.topSwapText}>{isSelfPrimary ? 'Show them' : 'Enlarge me'}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Bottom iOS Frosted Glass Call Control Dock */}
        <View style={[styles.bottomDockWrap, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.bottomDock}>
            <Pressable
              onPress={() => {
                toggleCallMute();
                setIsMuted((v) => !v);
              }}
              style={styles.dockItem}
            >
              <View style={[styles.dockCircle, isMuted && styles.dockCircleActive]}>
                {isMuted ? <MicOff size={20} color="#25131F" /> : <Mic size={20} color="#FFFFFF" />}
              </View>
              <Text style={styles.dockLabel}>{isMuted ? 'Unmute' : 'Mute'}</Text>
            </Pressable>

            <Pressable onPress={() => setIsSpeaker((v) => !v)} style={styles.dockItem}>
              <View style={[styles.dockCircle, isSpeaker && styles.dockCircleActive]}>
                {isSpeaker ? (
                  <Volume2 size={20} color="#25131F" />
                ) : (
                  <VolumeX size={20} color="#FFFFFF" />
                )}
              </View>
              <Text style={styles.dockLabel}>Speaker</Text>
            </Pressable>

            {activeCall.mode === 'audio' ? (
              <Pressable
                onPress={() => void upgradeActiveCallToVideo()}
                style={styles.dockItem}
              >
                <View style={styles.dockCircle}>
                  <Video size={20} color="#FFB3CA" />
                </View>
                <Text style={styles.dockLabel}>Video</Text>
              </Pressable>
              ) : (
              <Pressable
                onPress={() => {
                  toggleCallCamera();
                  setIsVideoPaused((v) => !v);
                }}
                style={styles.dockItem}
              >
                <View style={[styles.dockCircle, isVideoPaused && styles.dockCircleActive]}>
                  {isVideoPaused ? (
                    <VideoOff size={20} color="#25131F" />
                  ) : (
                    <Video size={20} color="#FFFFFF" />
                  )}
                </View>
                <Text style={styles.dockLabel}>{isVideoPaused ? 'Resume' : 'Pause'}</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                triggerImpactHaptic();
                void endActiveCall();
              }}
              style={styles.dockItem}
            >
              <View style={styles.endCircle}>
                <PhoneOff size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.dockLabel}>End</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  incomingBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 7, 14, 0.84)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  incomingCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 36,
    backgroundColor: '#25121D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 28,
    alignItems: 'center',
  },
  ringWrapper: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  ringPulse: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: 'rgba(255, 179, 202, 0.45)',
    backgroundColor: 'rgba(193, 63, 105, 0.25)',
  },
  callEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2.4,
    color: '#FFB3CA',
  },
  callerName: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  callSubtext: {
    marginTop: 4,
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.72)',
  },
  incomingActions: {
    marginTop: 30,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 44,
  },
  actionCol: {
    alignItems: 'center',
    gap: 8,
  },
  declineBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  activeStage: {
    flex: 1,
    backgroundColor: '#140A10',
    justifyContent: 'space-between',
  },
  fullStage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
  },
  pipWindow: {
    position: 'absolute',
    top: 96,
    right: 16,
    width: 124,
    height: 176,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: '#24101C',
    zIndex: 30,
  },
  remotePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#180C13',
  },
  cameraOffFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#23111C',
    gap: 6,
  },
  cameraOffLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.8)',
  },
  youTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  youTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  expandTag: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  audioGlowTop: {
    position: 'absolute',
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(193, 63, 105, 0.22)',
  },
  stageName: {
    marginTop: 18,
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  stageStatus: {
    marginTop: 6,
    fontSize: 14,
    color: 'rgba(255,255,255,0.75)',
    fontVariant: ['tabular-nums'],
  },
  topDock: {
    zIndex: 40,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  topGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 99,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingLeft: 6,
    paddingRight: 14,
    paddingVertical: 6,
  },
  topName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  topStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  topClock: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.78)',
    fontVariant: ['tabular-nums'],
  },
  topRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topRoundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topSwapBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topSwapText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  bottomDockWrap: {
    zIndex: 40,
    paddingHorizontal: 18,
  },
  bottomDock: {
    borderRadius: 32,
    backgroundColor: 'rgba(33, 16, 27, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingVertical: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  dockItem: {
    alignItems: 'center',
    gap: 6,
    minWidth: 60,
  },
  dockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockCircleActive: {
    backgroundColor: '#FFFFFF',
  },
  endCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
});
