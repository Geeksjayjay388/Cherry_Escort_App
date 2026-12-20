import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { C, triggerImpactHaptic, triggerSelectionHaptic } from './CherryUI';

interface AgeGateModalProps {
  onConfirm: () => void;
  onDecline: () => void;
}

export function AgeGateModal({ onConfirm, onDecline }: AgeGateModalProps) {
  const [checked, setChecked] = useState(false);

  return (
    <Modal visible transparent={false} animationType="fade" statusBarTranslucent>
      <View style={styles.screen}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.inner}>
            <Image
              source={require('../../assets/Cherry-Brand-Dark-Aligned.png')}
              style={styles.logo}
              resizeMode="contain"
            />

            <View style={styles.dividerBlock}>
              <Text style={styles.eyebrow}>ADULTS 18+ ONLY</Text>
              <Text style={styles.title}>Confirm your age</Text>
              <Text style={styles.desc}>
                Cherry is intended strictly for consenting adults aged 18 years and older. All members must follow Kenyan law and our community guidelines.
              </Text>
            </View>

            <Pressable
              onPress={() => {
                triggerSelectionHaptic();
                setChecked(!checked);
              }}
              style={[styles.checkboxRow, checked && styles.checkboxRowChecked]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
            >
              <View style={[styles.box, checked && styles.boxChecked]}>
                {checked ? <Check size={13} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <Text style={styles.checkboxLabel}>
                I confirm that I am at least 18 years old and agree to Cherry&apos;s community safety guidelines.
              </Text>
            </Pressable>

            <View style={styles.btnStack}>
              <Pressable
                onPress={() => {
                  triggerImpactHaptic();
                  onConfirm();
                }}
                disabled={!checked}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  !checked && styles.primaryBtnDisabled,
                  pressed && checked && { opacity: 0.9, transform: [{ scale: 0.99 }] },
                ]}
              >
                <Text style={styles.primaryBtnText}>I am 18 or older — Enter</Text>
              </Pressable>
              <Pressable
                onPress={onDecline}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && { backgroundColor: '#F4F0F2' },
                ]}
              >
                <Text style={styles.secondaryBtnText}>I am under 18 — Exit</Text>
              </Pressable>
            </View>

            <Text style={styles.footnote}>
              All members and companions on Cherry must be 18+.
            </Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

export function UnderageBlockedScreen({ onReturn }: { onReturn: () => void }) {
  return (
    <View style={styles.screen}>
      <View style={styles.inner}>
        <Image
          source={require('../../assets/Cherry-Brand-Dark-Aligned.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.dividerBlock}>
          <Text style={styles.title}>Access restricted</Text>
          <Text style={styles.desc}>
            Cherry is exclusively available to adults aged 18 years and older. You cannot continue if you are under 18.
          </Text>
        </View>
        <Pressable
          onPress={onReturn}
          style={({ pressed }) => [styles.secondaryBtn, pressed && { backgroundColor: '#F4F0F2' }]}
        >
          <Text style={styles.secondaryBtnText}>Return to age confirmation</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FAF9FA',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  inner: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: 24,
  },
  logo: {
    width: 170,
    height: 46,
  },
  dividerBlock: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5DEE1',
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.4,
    color: '#8D8187',
  },
  title: {
    fontSize: 27,
    fontWeight: '600',
    color: C.ink,
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  desc: {
    fontSize: 14,
    color: '#6E6268',
    lineHeight: 22,
    textAlign: 'center',
  },
  checkboxRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2DBDE',
    padding: 14,
  },
  checkboxRowChecked: {
    borderColor: C.roseButton,
  },
  box: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#B5A8AE',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxChecked: {
    backgroundColor: C.roseButton,
    borderColor: C.roseButton,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 13,
    color: '#4F4349',
    lineHeight: 19,
  },
  btnStack: {
    width: '100%',
    gap: 10,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 10,
    backgroundColor: C.roseButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '600',
  },
  secondaryBtn: {
    height: 44,
    width: '100%',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDD6D9',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#52464C',
    fontSize: 14,
    fontWeight: '500',
  },
  footnote: {
    fontSize: 12,
    color: '#8D8187',
    textAlign: 'center',
  },
});
