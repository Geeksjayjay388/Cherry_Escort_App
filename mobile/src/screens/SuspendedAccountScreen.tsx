import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AlertTriangle, LogOut, Mail, Send, ShieldCheck } from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { useCherry } from '../context/useCherry';
import { CherryBrandMark, PrimaryButton } from '../components/CherryUI';
import { formatRelativeTime } from '../utils/format';

export function SuspendedAccountScreen() {
  const { userAccount, suspensionAppeals, submitSuspensionAppeal, logout, openLegalModal } = useCherry();
  const [message, setMessage] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const existingAppeal = suspensionAppeals[0];
  const hasAppealed = suspensionAppeals.length > 0;
  const isAppealPending =
    existingAppeal?.status === 'submitted' || existingAppeal?.status === 'reviewing';
  const canSubmit = message.trim().length >= 20 && !sending && !hasAppealed;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSending(true);
    setNotice(null);
    try {
      const result = await submitSuspensionAppeal(message, contactInfo);
      if (result.ok) {
        setMessage('');
        setNotice({
          ok: true,
          text: 'Your appeal was sent to the admin team. You can check for a response below.',
        });
      } else {
        setNotice({
          ok: false,
          text: result.error || 'Could not send appeal. Please try again.',
        });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.bg }} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <CherryBrandMark size="md" showTagline />
        <Pressable onPress={() => void logout()} style={styles.logoutBtn}>
          <LogOut size={14} color={COLORS.ink} />
          <Text style={styles.logoutText}>Sign out</Text>
        </Pressable>
      </View>

      <LinearGradient colors={[COLORS.ink, COLORS.cherryDeep, COLORS.cherryDark]} style={styles.hero}>
        <View style={styles.heroIcon}>
          <AlertTriangle size={24} color="#FFC0D3" />
        </View>
        <Text style={styles.heroKicker}>CHERRY ACCOUNT NOTICE</Text>
        <Text style={styles.heroTitle}>Account suspended</Text>
        <Text style={styles.heroBody}>
          Access to Cherry is paused while this account is suspended. If you believe this happened
          by mistake, submit an appeal to the Trust & Safety team below.
        </Text>
      </LinearGradient>

      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Mail size={16} color={COLORS.cherry} />
          <Text style={styles.cardTitle}>Account contact</Text>
        </View>
        <Text style={styles.emailText}>{userAccount?.email || 'No email on file'}</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.appealHeader}>
          <View>
            <Text style={styles.kicker}>ACCOUNT REVIEW</Text>
            <Text style={styles.appealHeading}>Submit an appeal</Text>
          </View>
          <View style={styles.privateBadge}>
            <ShieldCheck size={12} color={COLORS.cherryDark} />
            <Text style={styles.privateText}>Private</Text>
          </View>
        </View>

        {hasAppealed ? (
          <View style={styles.statusNotice}>
            <Text style={styles.statusNoticeTitle}>
              {isAppealPending ? 'Your appeal has been submitted' : 'Your appeal review is complete'}
            </Text>
            <Text style={styles.statusNoticeBody}>
              {isAppealPending
                ? 'Please wait for the admin team to finish reviewing it. Only one appeal can be submitted per account.'
                : 'Check your appeal history below for the administrator response.'}
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 12, gap: 10 }}>
            <Text style={styles.label}>
              Message to the admin team ({message.trim().length}/20 min)
            </Text>
            <TextInput
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={3000}
              placeholder="Explain why you believe this suspension should be reviewed..."
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.textArea}
            />
            <Text style={styles.label}>Alternate contact (optional)</Text>
            <TextInput
              value={contactInfo}
              onChangeText={setContactInfo}
              maxLength={200}
              placeholder="Email address or phone number"
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.input}
            />
            {notice && (
              <Text
                style={[
                  styles.noticeBanner,
                  { backgroundColor: notice.ok ? COLORS.emeraldSoft : COLORS.roseSoft },
                  { color: notice.ok ? COLORS.emerald : COLORS.rose },
                ]}
              >
                {notice.text}
              </Text>
            )}
            <PrimaryButton
              title={sending ? 'Sending appeal...' : 'Send Appeal'}
              onPress={() => void handleSubmit()}
              disabled={!canSubmit}
              loading={sending}
              icon={<Send size={15} color={COLORS.white} />}
            />
          </View>
        )}
      </View>

      {suspensionAppeals.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Your appeal history</Text>
          <View style={{ gap: 10, marginTop: 10 }}>
            {suspensionAppeals.map((appeal) => (
              <View key={appeal.id} style={styles.appealItem}>
                <View style={styles.appealMeta}>
                  <Text style={styles.appealStatus}>{appeal.status.toUpperCase()}</Text>
                  <Text style={styles.appealTime}>{formatRelativeTime(appeal.createdAt)}</Text>
                </View>
                <Text style={styles.appealMessage}>{appeal.message}</Text>
                {!!appeal.adminResponse && (
                  <View style={styles.adminRespBox}>
                    <Text style={styles.adminRespText}>
                      <Text style={{ fontWeight: '700' }}>Admin response: </Text>
                      {appeal.adminResponse}
                    </Text>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.legalRow}>
        <Pressable onPress={() => openLegalModal('terms')}>
          <Text style={styles.legalLink}>Terms</Text>
        </Pressable>
        <Text style={{ color: COLORS.muted }}>•</Text>
        <Pressable onPress={() => openLegalModal('guidelines')}>
          <Text style={styles.legalLink}>Guidelines</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingTop: 54, paddingBottom: 40, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logoutText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  hero: { borderRadius: RADII.xl, padding: 22 },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, color: '#FFC0D3' },
  heroTitle: { fontSize: 24, fontWeight: '700', color: COLORS.white, marginTop: 4 },
  heroBody: { fontSize: 13, color: 'rgba(255,255,255,0.82)', marginTop: 8, lineHeight: 19 },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  emailText: { fontSize: 13, color: COLORS.muted, marginTop: 6 },
  appealHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kicker: { fontSize: 10, fontWeight: '800', color: COLORS.cherry, letterSpacing: 1.2 },
  appealHeading: { fontSize: 18, fontWeight: '700', color: COLORS.ink, marginTop: 2 },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.full,
  },
  privateText: { fontSize: 10, fontWeight: '700', color: COLORS.cherryDark },
  statusNotice: {
    marginTop: 12,
    backgroundColor: COLORS.amberSoft,
    borderRadius: RADII.md,
    padding: 14,
  },
  statusNoticeTitle: { fontSize: 14, fontWeight: '700', color: '#78350F' },
  statusNoticeBody: { fontSize: 12, color: '#92400E', marginTop: 4, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  textArea: {
    height: 110,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    backgroundColor: '#FFFCFD',
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
    color: COLORS.ink,
  },
  input: {
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    backgroundColor: '#FFFCFD',
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.ink,
  },
  noticeBanner: { padding: 10, borderRadius: RADII.sm, fontSize: 12, fontWeight: '600' },
  appealItem: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  appealMeta: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  appealStatus: { fontSize: 10, fontWeight: '800', color: COLORS.cherryDark },
  appealTime: { fontSize: 11, color: COLORS.muted },
  appealMessage: { fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  adminRespBox: {
    marginTop: 8,
    backgroundColor: COLORS.emeraldSoft,
    padding: 10,
    borderRadius: RADII.sm,
  },
  adminRespText: { fontSize: 12, color: '#065F46', lineHeight: 18 },
  legalRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, marginTop: 6 },
  legalLink: { fontSize: 12, fontWeight: '600', color: COLORS.cherryDark, textDecorationLine: 'underline' },
});
