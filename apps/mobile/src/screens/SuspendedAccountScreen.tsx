import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, LogOut, Mail, Send, ShieldAlert } from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { formatRelativeTime } from '../utils/format';
import { C } from '../components/CherryUI';

export function SuspendedAccountScreen() {
  const { userAccount, suspensionAppeals, submitSuspensionAppeal, requestSignOut } = useCherry();
  const [message, setMessage] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const existingAppeal = suspensionAppeals.find((a) => a.userId === userAccount?.uid) ?? null;

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await submitSuspensionAppeal(message, contactInfo);
      if (!res.ok) setError(res.error || 'Could not submit appeal.');
      else {
        setSubmittedNotice(true);
        setMessage('');
        setContactInfo('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <ShieldAlert size={28} color={C.roseDark} />
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>ACCOUNT SUSPENDED</Text>
          </View>
          <Text style={styles.title}>Your account is currently paused</Text>
          <Text style={styles.desc}>
            Trust &amp; Safety paused access for {userAccount?.email || 'your account'}. Booking,
            messaging, and profile activity are disabled while under review.
          </Text>

          {existingAppeal ? (
            <View style={styles.appealStatusBox}>
              <View style={styles.statusHeader}>
                <CheckCircle2 size={16} color={C.emerald} />
                <Text style={styles.statusTitle}>
                  Appeal status: <Text style={{ textTransform: 'capitalize' }}>{existingAppeal.status}</Text>
                </Text>
              </View>
              <Text style={styles.statusTime}>Submitted {formatRelativeTime(existingAppeal.createdAt)}</Text>
              <Text style={styles.appealQuote}>{existingAppeal.message}</Text>
              {existingAppeal.adminResponse ? (
                <View style={styles.adminRespBox}>
                  <Text style={styles.adminRespLabel}>Trust &amp; Safety Response</Text>
                  <Text style={styles.adminRespBody}>{existingAppeal.adminResponse}</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.form}>
              <View style={styles.formTitleRow}>
                <Mail size={16} color={C.roseButton} />
                <Text style={styles.formTitle}>Submit a review appeal</Text>
              </View>
              <TextInput
                value={contactInfo}
                onChangeText={setContactInfo}
                placeholder="Alternate contact phone or email (optional)"
                placeholderTextColor="#9A8991"
                style={styles.input}
              />
              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Explain your situation or any context for Trust & Safety (minimum 20 characters)..."
                placeholderTextColor="#9A8991"
                style={styles.textarea}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              {submittedNotice ? (
                <Text style={styles.successText}>Appeal submitted to Trust &amp; Safety.</Text>
              ) : null}
              <Pressable
                disabled={submitting}
                onPress={() => void handleSubmit()}
                style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Send size={15} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Send Appeal</Text>
                  </>
                )}
              </Pressable>
            </View>
          )}

          <Pressable onPress={requestSignOut} style={styles.logoutBtn}>
            <LogOut size={15} color={C.ink2} />
            <Text style={styles.logoutText}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },
  scroll: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  pillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#BE123C',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: C.inkDark,
    textAlign: 'center',
  },
  desc: {
    fontSize: 13,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  form: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  formTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  formTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.ink,
  },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 12,
    fontSize: 13,
    color: C.ink,
  },
  textarea: {
    minHeight: 96,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    fontSize: 13,
    color: C.ink,
  },
  errorText: {
    fontSize: 12,
    color: '#BE123C',
  },
  successText: {
    fontSize: 12,
    color: '#047857',
  },
  submitBtn: {
    height: 46,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  appealStatusBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF9FA',
    padding: 14,
    gap: 6,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: C.ink,
  },
  statusTime: {
    fontSize: 11,
    color: C.muted,
  },
  appealQuote: {
    fontSize: 12.5,
    color: C.ink2,
    lineHeight: 18,
  },
  adminRespBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
  },
  adminRespLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: C.roseButton,
  },
  adminRespBody: {
    fontSize: 12,
    color: C.ink,
    marginTop: 2,
  },
  logoutBtn: {
    marginTop: 8,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoutText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.ink2,
  },
});
