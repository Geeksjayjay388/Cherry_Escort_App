import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShieldCheck, X } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { C } from './CherryUI';

export function LegalInfoModal() {
  const insets = useSafeAreaInsets();
  const { legalModalTab, closeLegalModal, openLegalModal } = useCherry();

  if (!legalModalTab) return null;

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={closeLegalModal}>
      <View style={styles.screen}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
          <Image
            source={require('../../assets/Cherry-Brand-Dark-Aligned.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Pressable onPress={closeLegalModal} style={styles.closeBtn} accessibilityLabel="Close legal info">
            <X size={18} color={C.ink} />
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => openLegalModal('terms')}
            style={[styles.tabPill, legalModalTab === 'terms' && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, legalModalTab === 'terms' && styles.tabTextActive]}>
              Terms &amp; Conditions
            </Text>
          </Pressable>
          <Pressable
            onPress={() => openLegalModal('guidelines')}
            style={[styles.tabPill, legalModalTab === 'guidelines' && styles.tabPillActive]}
          >
            <Text style={[styles.tabText, legalModalTab === 'guidelines' && styles.tabTextActive]}>
              Community Guidelines
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.eyebrowRow}>
            <ShieldCheck size={14} color={C.roseButton} />
            <Text style={styles.eyebrowText}>KENYA PLATFORM POLICY</Text>
          </View>

          <Text style={styles.title}>
            {legalModalTab === 'terms'
              ? 'Cherry Terms & Conditions'
              : 'Cherry Community Guidelines'}
          </Text>
          <Text style={styles.lead}>
            {legalModalTab === 'terms'
              ? 'These terms govern your access to Cherry across Nairobi, Mombasa, Kisumu, Nakuru, and all cities in Kenya.'
              : 'Our shared standards ensure every encounter arranged on Cherry remains respectful, safe, verified, and strictly consensual.'}
          </Text>

          {legalModalTab === 'terms' ? (
            <View style={styles.card}>
              <Section
                num="1. Eligibility & 18+ Verification"
                text="You must be at least 18 years of age and legally permitted to enter binding agreements under Kenyan law. Accounts discovered to belong to minors are permanently suspended immediately."
              />
              <Section
                num="2. Social Companionship & Conduct"
                text="Cherry facilitates curated social companionship bookings, private messaging, and transparent KES / USD scheduling. Harassment, coercion, unlawful requests, or off-platform payment scams are strictly prohibited."
              />
              <Section
                num="3. Escrow & Cancellation Policy"
                text="Escrow payments submitted inside Cherry Chat are protected and held securely until both parties conclude the scheduled arrangement or a Trust & Safety review resolves a dispute."
              />
              <Section
                num="4. Discretion & Privacy"
                text="Members may use discreet billing descriptors, hide online last-seen timestamps, and must never screenshot, leak, or distribute private media shared in Cherry chat."
              />
            </View>
          ) : (
            <View style={styles.card}>
              <Section
                num="Mutual Consent & Respect"
                text="Respect every companion's listed boundaries, hourly rates, and meeting preferences at all times. Consent is ongoing and can be withdrawn at any moment."
              />
              <Section
                num="Zero Tolerance for Exploitation"
                text="Cherry maintains strict zero tolerance for human trafficking, underage participation, non-consensual sharing, intimidation, or abusive conduct."
              />
              <Section
                num="Public Venue First & SOS Tools"
                text="For first-time introductions, we strongly encourage verified public hospitality lounges in Nairobi or major Kenya hubs and keeping live safety check-ins active."
              />
              <Section
                num="Authentic Profiles"
                text="Companions must upload authentic photos and accurate rates. Trust & Safety reviews verification applications and reports promptly."
              />
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Section({ num, text }: { num: string; text: string }) {
  return (
    <View style={styles.sectionBlock}>
      <Text style={styles.sectionTitle}>{num}</Text>
      <Text style={styles.sectionText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logo: {
    width: 124,
    height: 44,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FAF4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3EAEE',
  },
  tabPill: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F6EEF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: C.ink,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.muted,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  body: {
    padding: 18,
    paddingBottom: 42,
    gap: 12,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: C.roseButton,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: C.ink,
  },
  lead: {
    fontSize: 13.5,
    color: C.muted,
    lineHeight: 20,
  },
  card: {
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 18,
    gap: 18,
  },
  sectionBlock: {
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: C.ink,
  },
  sectionText: {
    fontSize: 13.5,
    color: C.ink2,
    lineHeight: 20,
  },
});
