import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { C } from './CherryUI';

interface AgeGateModalProps {
  onConfirm: () => void;
  onDecline: () => void;
}

export function AgeGateModal({ onConfirm, onDecline }: AgeGateModalProps) {
  const [checked, setChecked] = useState(false);

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardContent}>
            <View style={styles.logoWrap}>
              <Image
                source={require('../../assets/Cherry-Brand-Aligned.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>

            <View style={styles.pillRow}>
              <View style={styles.badge}>
                <ShieldCheck size={14} color="#F42E85" />
                <Text style={styles.badgeText}>18+ Adults-Only Kenya Platform</Text>
              </View>
            </View>

            <Text style={styles.title}>Adults 18+ Verification</Text>
            <Text style={styles.desc}>
              Cherry is a strictly 18+ companion booking platform operating across Kenya.
              All members and companions must be consenting adults complying with Kenyan
              law and Cherry&apos;s community safety guidelines.
            </Text>

            <Pressable
              onPress={() => setChecked(!checked)}
              style={[styles.checkboxRow, checked && styles.checkboxRowChecked]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
            >
              <View style={[styles.box, checked && styles.boxChecked]}>
                {checked ? <Text style={styles.boxCheck}>✓</Text> : null}
              </View>
              <Text style={styles.checkboxLabel}>
                I confirm that I am at least 18 years old and agree to Cherry&apos;s strict
                zero-tolerance policy on exploitation, trafficking, and non-consensual behavior.
              </Text>
            </Pressable>

            <View style={styles.btnStack}>
              <Pressable
                onPress={onConfirm}
                disabled={!checked}
                style={[styles.primaryBtn, !checked && styles.primaryBtnDisabled]}
              >
                <Text style={styles.primaryBtnText}>Enter Cherry Kenya (18+)</Text>
              </Pressable>
              <Pressable onPress={onDecline} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>I am under 18 — Leave</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function UnderageBlockedScreen({ onReturn }: { onReturn: () => void }) {
  return (
    <View style={styles.blockedScreen}>
      <View style={styles.blockedCard}>
        <Text style={styles.blockedTitle}>Access Restricted</Text>
        <Text style={styles.blockedDesc}>
          Cherry is exclusively available to adults aged 18 years and older. You cannot
          access this platform if you are under 18.
        </Text>
        <Pressable onPress={onReturn} style={styles.blockedBtn}>
          <Text style={styles.blockedBtnText}>Return to Age Verification</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 10, 14, 0.90)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: 28,
    backgroundColor: '#26131E',
    borderWidth: 1,
    borderColor: 'rgba(255, 179, 202, 0.28)',
    overflow: 'hidden',
  },
  cardContent: {
    padding: 24,
  },
  logoWrap: {
    alignItems: 'center',
    marginBottom: 14,
  },
  logo: {
    width: 140,
    height: 60,
  },
  pillRow: {
    alignItems: 'center',
    marginBottom: 14,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#FFEBF2',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 10,
  },
  desc: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 18,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    padding: 14,
    marginBottom: 18,
  },
  checkboxRowChecked: {
    borderColor: 'rgba(244, 46, 133, 0.65)',
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  boxChecked: {
    backgroundColor: '#F42E85',
    borderColor: '#F42E85',
  },
  boxCheck: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
    lineHeight: 18,
  },
  btnStack: {
    gap: 10,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F42E85',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: 'rgba(255,255,255,0.84)',
    fontSize: 12.5,
    fontWeight: '600',
  },
  blockedScreen: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  blockedCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  blockedTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: C.inkDark,
  },
  blockedDesc: {
    fontSize: 13.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  blockedBtn: {
    marginTop: 4,
    paddingHorizontal: 18,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockedBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.inkDark,
  },
});
