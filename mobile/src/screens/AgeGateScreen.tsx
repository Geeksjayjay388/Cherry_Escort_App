import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ShieldCheck } from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { CherryBrandMark, PrimaryButton } from '../components/CherryUI';
import { useCherry } from '../context/useCherry';

export function AgeGateScreen({ onAccept }: { onAccept: () => void }) {
  const { openLegalModal } = useCherry();
  const [declined, setDeclined] = useState(false);

  return (
    <LinearGradient colors={['#29121C', '#4A1F31', '#7A2546']} style={styles.root}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <View style={styles.header}>
            <CherryBrandMark size="lg" showTagline />
            <View style={styles.agePill}>
              <Text style={styles.agePillText}>18+ ADULTS ONLY</Text>
            </View>
          </View>

          <Text style={styles.title}>Kenya's private companionship marketplace.</Text>
          <Text style={styles.body}>
            Cherry connects verified adults across Nairobi, Mombasa, Kisumu, and Kenya for lawful,
            non-sexual social companionship, fine dining, travel, and events.
          </Text>

          <View style={styles.noticeBox}>
            <ShieldCheck size={18} color={COLORS.cherry} />
            <Text style={styles.noticeText}>
              You must be at least 18 years old to enter, create an account, or browse profiles.
            </Text>
          </View>

          {declined ? (
            <View style={styles.declinedBox}>
              <Text style={styles.declinedTitle}>Access Restricted</Text>
              <Text style={styles.declinedBody}>
                Cherry is strictly reserved for adults aged 18+. Come back when you meet the age
                requirement.
              </Text>
              <Pressable onPress={() => setDeclined(false)} style={styles.retryBtn}>
                <Text style={styles.retryText}>Go Back</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              <PrimaryButton title="I am 18 or older — Enter Cherry" onPress={onAccept} />
              <Pressable onPress={() => setDeclined(true)} style={styles.exitBtn}>
                <Text style={styles.exitBtnText}>I am under 18 — Exit</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.legalRow}>
            <Pressable onPress={() => openLegalModal('terms')}>
              <Text style={styles.legalLink}>Terms & Conditions</Text>
            </Pressable>
            <Text style={styles.legalDot}>•</Text>
            <Pressable onPress={() => openLegalModal('guidelines')}>
              <Text style={styles.legalLink}>Community Guidelines</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.xl,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  agePill: {
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.full,
  },
  agePillText: { fontSize: 10, fontWeight: '800', color: COLORS.cherryDark },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.ink,
    lineHeight: 30,
  },
  body: {
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 21,
    marginTop: 10,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.md,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  noticeText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 19, fontWeight: '500' },
  actions: { marginTop: 20, gap: 10 },
  exitBtn: {
    height: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  declinedBox: {
    marginTop: 18,
    backgroundColor: COLORS.roseSoft,
    borderRadius: RADII.md,
    padding: 16,
  },
  declinedTitle: { fontSize: 15, fontWeight: '700', color: COLORS.rose },
  declinedBody: { fontSize: 13, color: COLORS.ink, marginTop: 4, lineHeight: 19 },
  retryBtn: { marginTop: 10, alignSelf: 'flex-start' },
  retryText: { fontSize: 13, fontWeight: '700', color: COLORS.cherryDark },
  legalRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  legalLink: { fontSize: 12, fontWeight: '600', color: COLORS.cherryDark, textDecorationLine: 'underline' },
  legalDot: { color: COLORS.muted },
});
