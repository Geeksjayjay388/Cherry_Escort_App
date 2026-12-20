import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useCherry } from '../context/MobileCherryContext';
import { C, triggerImpactHaptic, useReducedMotion } from './CherryUI';

export function SignOutConfirmModal() {
  const { signOutConfirmOpen, cancelSignOut, confirmSignOut } = useCherry();
  const reducedMotion = useReducedMotion();
  const [rendered, setRendered] = useState(signOutConfirmOpen);
  const [signingOut, setSigningOut] = useState(false);

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.94)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (signOutConfirmOpen) {
      setSigningOut(false);
      setRendered(true);
      if (reducedMotion) {
        backdropOpacity.setValue(1);
        cardScale.setValue(1);
        cardOpacity.setValue(1);
        return;
      }
      backdropOpacity.setValue(0);
      cardScale.setValue(0.94);
      cardOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(cardScale, {
          toValue: 1,
          friction: 9,
          tension: 120,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (rendered) {
      if (reducedMotion) {
        setRendered(false);
        return;
      }
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 140,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacity, {
          toValue: 0,
          duration: 130,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardScale, {
          toValue: 0.95,
          duration: 130,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setRendered(false);
      });
    }
  }, [signOutConfirmOpen, rendered, reducedMotion, backdropOpacity, cardOpacity, cardScale]);

  const handleConfirm = async () => {
    if (signingOut) return;
    triggerImpactHaptic();
    setSigningOut(true);
    try {
      await confirmSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (!rendered) return null;

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (!signingOut) cancelSignOut();
      }}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            disabled={signingOut}
            onPress={cancelSignOut}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.dialog,
            {
              opacity: cardOpacity,
              transform: [{ scale: cardScale }],
            },
          ]}
        >
          <View style={styles.body}>
            <Text style={styles.title}>Sign out?</Text>
            <Text style={styles.message}>
              Are you sure you want to sign out of your Cherry account?
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <Pressable
              disabled={signingOut}
              onPress={cancelSignOut}
              style={({ pressed }) => [
                styles.actionBtn,
                styles.cancelBtn,
                pressed && styles.cancelPressed,
              ]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              disabled={signingOut}
              onPress={() => void handleConfirm()}
              style={({ pressed }) => [
                styles.actionBtn,
                pressed && styles.confirmPressed,
              ]}
            >
              <Text style={styles.confirmText}>
                {signingOut ? 'Signing out…' : 'Sign Out'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(29, 11, 21, 0.42)',
  },
  dialog: {
    width: '100%',
    maxWidth: 300,
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(239, 224, 231, 0.9)',
    overflow: 'hidden',
    shadowColor: '#25131F',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 32,
    elevation: 18,
  },
  body: {
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: C.inkDark,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  message: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 19,
    color: '#6B5362',
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#EFE4E9',
  },
  actionBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    borderRightWidth: 1,
    borderRightColor: '#EFE4E9',
  },
  cancelPressed: {
    backgroundColor: '#FAF6F8',
  },
  confirmPressed: {
    backgroundColor: '#FFF3F7',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6B5362',
  },
  confirmText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#C13F69',
  },
});
