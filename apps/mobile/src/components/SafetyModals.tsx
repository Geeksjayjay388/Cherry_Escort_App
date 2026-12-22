import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Phone,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { REPORT_REASONS } from '../services/marketplaceData';
import { C, triggerSelectionHaptic, useReducedMotion } from './CherryUI';

export function ReportModal() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { reportTarget, closeReportModal, submitSafetyReport } = useCherry();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [step, setStep] = useState<'form' | 'confirm' | 'success'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(280)).current;

  useEffect(() => {
    if (!reportTarget) return;
    setReason(REPORT_REASONS[0]);
    setDetails('');
    setStep('form');
    setSubmitting(false);
    setErrorMsg(null);
    if (reduced) {
      fade.setValue(1);
      slide.setValue(0);
    } else {
      fade.setValue(0);
      slide.setValue(240);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 190, useNativeDriver: true }),
        Animated.spring(slide, {
          toValue: 0,
          damping: 26,
          stiffness: 290,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [reportTarget?.targetId, reportTarget?.targetType, reduced, fade, slide]);

  if (!reportTarget) return null;

  const handleClose = () => {
    if (submitting) return;
    if (reduced) {
      closeReportModal();
      return;
    }
    Animated.parallel([
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 260, duration: 160, useNativeDriver: true }),
    ]).start(() => {
      closeReportModal();
    });
  };

  const handleConfirmSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await submitSafetyReport({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        targetName: reportTarget.targetName,
        reason,
        details: details.trim(),
      });
      if (res.ok) {
        triggerSelectionHaptic();
        setStep('success');
      } else {
        setErrorMsg(res.error || 'Could not submit your report. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(37,19,31,0.58)', opacity: fade }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16), transform: [{ translateY: slide }] },
          ]}
        >
          <View style={styles.sheetHeader}>
            <View style={styles.headerTitleRow}>
              {step === 'success' ? (
                <CheckCircle2 size={18} color="#059669" />
              ) : (
                <ShieldAlert size={18} color={C.roseDark} />
              )}
              <Text style={styles.sheetTitle}>
                {step === 'form'
                  ? 'Report Account'
                  : step === 'confirm'
                  ? 'Confirm Report'
                  : 'Report Received'}
              </Text>
            </View>
            <Pressable disabled={submitting} onPress={handleClose} style={styles.closeBtn}>
              <X size={18} color={C.inkDark} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {step === 'form' && (
              <>
                <View style={styles.targetPill}>
                  <Text style={styles.targetPillText}>
                    Reporting <Text style={{ fontWeight: '700' }}>{reportTarget.targetName}</Text> ({reportTarget.targetType})
                  </Text>
                </View>

                <Text style={styles.label}>Select reason</Text>
                <View style={styles.reasonList}>
                  {REPORT_REASONS.map((r) => {
                    const active = reason === r;
                    return (
                      <Pressable
                        key={r}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setReason(r);
                          setErrorMsg(null);
                        }}
                        style={[styles.reasonItem, active && styles.reasonItemActive]}
                      >
                        <View style={[styles.radio, active && styles.radioActive]}>
                          {active ? <View style={styles.radioDot} /> : null}
                        </View>
                        <Text style={[styles.reasonText, active && { fontWeight: '600', color: C.inkDark }]}>
                          {r}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <Text style={styles.label}>
                    Additional details <Text style={{ fontWeight: '400', color: C.muted }}>(optional)</Text>
                  </Text>
                  <Text style={{ fontSize: 11, color: C.muted, fontVariant: ['tabular-nums'] }}>
                    {details.length}/1000
                  </Text>
                </View>
                <TextInput
                  value={details}
                  onChangeText={setDetails}
                  maxLength={1000}
                  placeholder="Share any relevant dates, messages, or context..."
                  placeholderTextColor="#9A8991"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={styles.textarea}
                />

                <View style={styles.footerRow}>
                  <Pressable onPress={handleClose} style={styles.cancelBtn}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerSelectionHaptic();
                      setErrorMsg(null);
                      setStep('confirm');
                    }}
                    style={[styles.submitDangerBtn, { backgroundColor: C.inkDark }]}
                  >
                    <Text style={styles.submitDangerBtnText}>Review Report</Text>
                  </Pressable>
                </View>
              </>
            )}

            {step === 'confirm' && (
              <>
                <View style={styles.cardBox}>
                  <View>
                    <Text style={{ fontSize: 11.5, color: C.muted }}>Account reported</Text>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: C.inkDark, marginTop: 2 }}>
                      {reportTarget.targetName} ({reportTarget.targetType})
                    </Text>
                  </View>
                  <View style={{ height: 1, backgroundColor: C.border }} />
                  <View>
                    <Text style={{ fontSize: 11.5, color: C.muted }}>Selected reason</Text>
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: C.inkDark, marginTop: 2 }}>
                      {reason}
                    </Text>
                  </View>
                  <View style={{ height: 1, backgroundColor: C.border }} />
                  <View>
                    <Text style={{ fontSize: 11.5, color: C.muted }}>Additional context</Text>
                    <Text style={{ fontSize: 13, color: C.ink2, marginTop: 2, lineHeight: 18 }}>
                      {details.trim() || 'None provided'}
                    </Text>
                  </View>
                </View>

                {errorMsg ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'flex-start',
                      gap: 8,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#FECDD3',
                      backgroundColor: '#FFF1F2',
                      padding: 12,
                    }}
                  >
                    <AlertTriangle size={16} color="#E11D48" />
                    <Text style={{ flex: 1, fontSize: 12.5, color: '#9F1239', lineHeight: 18 }}>
                      {errorMsg}
                    </Text>
                  </View>
                ) : null}

                <View style={[styles.footerRow, { justifyContent: 'space-between' }]}>
                  <Pressable
                    disabled={submitting}
                    onPress={() => {
                      setErrorMsg(null);
                      setStep('form');
                    }}
                    style={[styles.cancelBtn, { flexDirection: 'row', gap: 6, opacity: submitting ? 0.5 : 1 }]}
                  >
                    <ArrowLeft size={15} color={C.inkDark} />
                    <Text style={styles.cancelBtnText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    disabled={submitting}
                    onPress={() => void handleConfirmSubmit()}
                    style={[styles.submitDangerBtn, { minWidth: 152, opacity: submitting ? 0.75 : 1 }]}
                  >
                    {submitting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitDangerBtnText}>Confirm &amp; Submit</Text>
                    )}
                  </Pressable>
                </View>
              </>
            )}

            {step === 'success' && (
              <View style={{ alignItems: 'center', paddingVertical: 14, gap: 12 }}>
                <View
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 16,
                    backgroundColor: '#ECFDF5',
                    borderWidth: 1,
                    borderColor: '#A7F3D0',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <CheckCircle2 size={26} color="#059669" />
                </View>
                <Text style={{ fontSize: 16.5, fontWeight: '700', color: C.inkDark, textAlign: 'center' }}>
                  Your report has been submitted
                </Text>
                <Text style={{ fontSize: 13.5, color: C.muted, textAlign: 'center', lineHeight: 20, paddingHorizontal: 8 }}>
                  Our Trust &amp; Safety team has received your confidential report regarding {reportTarget.targetName} and will review it promptly.
                </Text>
                <Pressable
                  onPress={handleClose}
                  style={[styles.darkBtn, { width: '100%', marginTop: 6 }]}
                >
                  <Text style={styles.darkBtnText}>Done</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function EmergencyModal() {
  const insets = useSafeAreaInsets();
  const { emergencyModalOpen, setEmergencyModalOpen, userAccount, pushToast } = useCherry();
  const [checkInActive, setCheckInActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(3600);
  const [trustedAlerted, setTrustedAlerted] = useState(false);

  useEffect(() => {
    if (!checkInActive) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [checkInActive]);

  if (!emergencyModalOpen) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const trusted = userAccount?.trustedContact;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => setEmergencyModalOpen(false)}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setEmergencyModalOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.emergencyHeader}>
            <View style={styles.headerTitleRow}>
              <Siren size={20} color="#FFFFFF" />
              <Text style={styles.emergencyTitle}>Cherry Safety &amp; SOS Center</Text>
            </View>
            <Pressable onPress={() => setEmergencyModalOpen(false)} style={styles.emergencyClose}>
              <X size={18} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody}>
            <View style={styles.sosBanner}>
              <Text style={styles.sosBannerTitle}>Emergency Help (Kenya)</Text>
              <Text style={styles.sosBannerDesc}>
                If you feel unsafe, exit immediately to a public area and contact local emergency services or your trusted contact.
              </Text>
              <View style={styles.dialRow}>
                <Pressable
                  onPress={() => void Linking.openURL('tel:999')}
                  style={styles.dialBtn}
                >
                  <Phone size={15} color="#FFFFFF" />
                  <Text style={styles.dialBtnText}>Police 999</Text>
                </Pressable>
                <Pressable
                  onPress={() => void Linking.openURL('tel:112')}
                  style={styles.dialBtn}
                >
                  <Phone size={15} color="#FFFFFF" />
                  <Text style={styles.dialBtnText}>Emergency 112</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.cardBox}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.headerTitleRow}>
                  <Clock size={16} color={C.roseDark} />
                  <Text style={styles.cardBoxTitle}>Safety Check-in Timer</Text>
                </View>
                <Text style={styles.timerValue}>
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </Text>
              </View>
              <Text style={styles.cardBoxDesc}>
                Start a 60-minute date safety timer. Confirm when you are home safe.
              </Text>
              {!checkInActive ? (
                <Pressable
                  onPress={() => {
                    setSecondsLeft(3600);
                    setCheckInActive(true);
                    pushToast({
                      title: 'Safety timer started',
                      description: '60-minute Nairobi safety check-in active.',
                      variant: 'info',
                    });
                  }}
                  style={styles.darkBtn}
                >
                  <Text style={styles.darkBtnText}>Start 60-min Safety Timer</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    setCheckInActive(false);
                    pushToast({
                      title: 'Marked safe',
                      description: 'Glad you checked in safely.',
                      variant: 'success',
                    });
                  }}
                  style={styles.safeBtn}
                >
                  <CheckCircle2 size={15} color="#FFFFFF" />
                  <Text style={styles.darkBtnText}>I am Safe — End Timer</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.cardBox}>
              <Text style={styles.cardBoxTitle}>Trusted Contact Alert</Text>
              {trusted?.name && trusted?.phone ? (
                <>
                  <Text style={styles.cardBoxDesc}>
                    Emergency contact: <Text style={{ fontWeight: '700' }}>{trusted.name}</Text> ({trusted.phone})
                  </Text>
                  <Pressable
                    onPress={() => {
                      setTrustedAlerted(true);
                      pushToast({
                        title: 'Emergency contact alerted',
                        description: `Safety alert sent to ${trusted.name}.`,
                        variant: 'warning',
                      });
                    }}
                    style={styles.outlineBtn}
                  >
                    <Text style={styles.outlineBtnText}>
                      {trustedAlerted ? 'Trusted Contact Notified ✓' : 'Alert Trusted Contact Now'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Text style={styles.cardBoxDesc}>
                  Add a trusted contact in your Profile Settings to trigger one-tap safety alerts.
                </Text>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(37,19,31,0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: C.inkDark,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    padding: 18,
    gap: 12,
  },
  targetPill: {
    backgroundColor: '#FFF1F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  targetPillText: {
    fontSize: 12.5,
    color: C.inkDark,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: C.inkDark,
    marginTop: 4,
  },
  reasonList: {
    gap: 8,
  },
  reasonItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
  },
  reasonItemActive: {
    borderColor: C.roseBright,
    backgroundColor: '#FCE7EF',
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#C5B3BC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: C.roseBright,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.roseBright,
  },
  reasonText: {
    flex: 1,
    fontSize: 12.5,
    color: C.ink2,
  },
  textarea: {
    minHeight: 88,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    fontSize: 13,
    color: C.inkDark,
    backgroundColor: '#FFFDFD',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.inkDark,
  },
  submitDangerBtn: {
    height: 44,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: C.roseDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDangerBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emergencyHeader: {
    backgroundColor: '#D91F55',
    paddingHorizontal: 18,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emergencyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emergencyClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosBanner: {
    borderRadius: 18,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    padding: 14,
    gap: 8,
  },
  sosBannerTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#9F1239',
  },
  sosBannerDesc: {
    fontSize: 12,
    color: '#881337',
    lineHeight: 17,
  },
  dialRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  dialBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#E11D48',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dialBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  cardBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardBoxTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: C.inkDark,
  },
  cardBoxDesc: {
    fontSize: 12,
    color: C.muted,
    lineHeight: 17,
  },
  timerValue: {
    fontSize: 14,
    fontWeight: '700',
    color: C.roseDark,
    fontVariant: ['tabular-nums'],
  },
  darkBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: C.inkDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  darkBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  outlineBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.roseDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnText: {
    color: C.roseDark,
    fontSize: 12.5,
    fontWeight: '700',
  },
});
