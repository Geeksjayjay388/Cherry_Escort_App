import React, { useEffect, useState } from 'react';
import {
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
  CheckCircle2,
  Clock,
  Phone,
  ShieldAlert,
  Siren,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { REPORT_REASONS } from '../services/marketplaceData';
import { C } from './CherryUI';

export function ReportModal() {
  const insets = useSafeAreaInsets();
  const { reportTarget, closeReportModal, submitSafetyReport } = useCherry();
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  if (!reportTarget) return null;

  const handleSubmit = async () => {
    await submitSafetyReport({
      targetType: reportTarget.targetType,
      targetId: reportTarget.targetId,
      targetName: reportTarget.targetName,
      reason,
      details: details || reason,
    });
    setDetails('');
    closeReportModal();
  };

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={closeReportModal}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeReportModal} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.sheetHeader}>
            <View style={styles.headerTitleRow}>
              <ShieldAlert size={18} color={C.roseDark} />
              <Text style={styles.sheetTitle}>Report Safety Concern</Text>
            </View>
            <Pressable onPress={closeReportModal} style={styles.closeBtn}>
              <X size={18} color={C.inkDark} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody}>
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
                    onPress={() => setReason(r)}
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

            <Text style={styles.label}>Details for Trust &amp; Safety Team</Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              placeholder="Describe what happened so our moderation team can take action..."
              placeholderTextColor="#9A8991"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.textarea}
            />

            <View style={styles.footerRow}>
              <Pressable onPress={closeReportModal} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => void handleSubmit()} style={styles.submitDangerBtn}>
                <Text style={styles.submitDangerBtnText}>Submit Report</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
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
