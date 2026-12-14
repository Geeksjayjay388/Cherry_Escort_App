import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BookOpen, HeartHandshake, ShieldCheck, X } from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { useCherry } from '../context/useCherry';

const TERMS_SECTIONS = [
  {
    title: '1. Who may use Cherry',
    body: 'Cherry is for adults aged 18 and over. By creating or using an account, you confirm that you are at least 18, can enter into an agreement, and will provide accurate account information.',
  },
  {
    title: '2. What Cherry provides',
    body: 'Cherry provides tools for adults to discover and arrange lawful, non-sexual social companionship, communicate, request bookings, and use Cherry Escrow payment protection.',
  },
  {
    title: '3. Accounts and profiles',
    body: 'Keep profile details, prices, availability, and photos accurate and current. Only upload content you own or have permission to use.',
  },
  {
    title: '4. Bookings, boundaries, and payments',
    body: 'Review booking details, price, timing, and boundaries before confirming. Funds placed in Cherry Escrow remain protected until completion.',
  },
  {
    title: '5. Privacy and member content',
    body: 'Do not disclose another member’s private messages, photos, or live location without consent. Cherry aligns with Kenya’s Data Protection Act, 2019 principles.',
  },
  {
    title: '6. Safety, moderation, and appeals',
    body: 'Cherry may review reports or suspend accounts to protect members. Suspended accounts may submit one appeal for administrator review.',
  },
];

const GUIDELINE_SECTIONS = [
  {
    title: 'Adults only (18+)',
    body: 'Every account holder and participant must be 18 or older.',
  },
  {
    title: 'Lawful social companionship',
    body: 'Cherry is for non-sexual companionship, dining, travel, and events. Exploitation or unlawful requests result in immediate suspension.',
  },
  {
    title: 'Consent and boundaries',
    body: 'Respect stated boundaries and ongoing consent at every stage.',
  },
  {
    title: 'Protect privacy & meet safely',
    body: 'Meet in public hospitality venues when first connecting, tell a trusted contact, and use Cherry Escrow.',
  },
];

export function LegalInfoModal() {
  const { legalModalTab, closeLegalModal } = useCherry();
  const [tab, setTab] = useState<'terms' | 'guidelines'>('terms');

  useEffect(() => {
    if (legalModalTab) setTab(legalModalTab);
  }, [legalModalTab]);

  if (!legalModalTab) return null;

  const sections = tab === 'terms' ? TERMS_SECTIONS : GUIDELINE_SECTIONS;

  return (
    <Modal visible animationType="slide" onRequestClose={closeLegalModal}>
      <View style={styles.root}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            {tab === 'terms' ? (
              <BookOpen size={18} color={COLORS.cherry} />
            ) : (
              <HeartHandshake size={18} color={COLORS.cherry} />
            )}
            <Text style={styles.headerTitle}>
              {tab === 'terms' ? 'Terms & Conditions' : 'Community Guidelines'}
            </Text>
          </View>
          <Pressable onPress={closeLegalModal} style={styles.closeBtn}>
            <X size={18} color={COLORS.ink} />
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setTab('terms')}
            style={[styles.tabBtn, tab === 'terms' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'terms' && styles.tabTextActive]}>
              Terms & Conditions
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('guidelines')}
            style={[styles.tabBtn, tab === 'guidelines' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, tab === 'guidelines' && styles.tabTextActive]}>
              Guidelines & Rules
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.banner}>
            <ShieldCheck size={16} color={COLORS.cherry} />
            <Text style={styles.bannerText}>
              Cherry is strictly for adults 18+. These rules apply to clients and companions across
              Kenya.
            </Text>
          </View>

          {sections.map((sec) => (
            <View key={sec.title} style={styles.card}>
              <Text style={styles.secTitle}>{sec.title}</Text>
              <Text style={styles.secBody}>{sec.body}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, paddingTop: 48 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.ink },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabRow: {
    flexDirection: 'row',
    marginHorizontal: 18,
    backgroundColor: COLORS.cherrySoft,
    padding: 4,
    borderRadius: RADII.md,
    marginBottom: 12,
  },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  tabBtnActive: { backgroundColor: COLORS.white },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  tabTextActive: { color: COLORS.cherryDark, fontWeight: '700' },
  scroll: { padding: 18, paddingTop: 4, gap: 12, paddingBottom: 40 },
  banner: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  bannerText: { flex: 1, fontSize: 12, color: COLORS.ink, lineHeight: 18 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secTitle: { fontSize: 15, fontWeight: '700', color: COLORS.ink },
  secBody: { fontSize: 13, color: COLORS.muted, marginTop: 6, lineHeight: 20 },
});
