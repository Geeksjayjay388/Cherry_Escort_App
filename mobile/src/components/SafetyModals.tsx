import React, { useState } from 'react';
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
import {
  AlertTriangle,
  Flag,
  Phone,
  PhoneCall,
  PhoneOff,
  ShieldAlert,
  Video,
  X,
} from 'lucide-react-native';
import { COLORS, RADII } from '../theme/tokens';
import { REPORT_REASONS } from '../services/marketplaceData';
import { useCherry } from '../context/useCherry';
import { PrimaryButton } from './CherryUI';

export function SafetyModals() {
  const {
    reportTarget,
    closeReportModal,
    submitSafetyReport,
    emergencyModalOpen,
    setEmergencyModalOpen,
    userAccount,
    incomingCall,
    activeCall,
    acceptIncomingCall,
    declineIncomingCall,
    endActiveCall,
  } = useCherry();

  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitReport = async () => {
    if (!reportTarget) return;
    setSubmitting(true);
    try {
      await submitSafetyReport({
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        targetName: reportTarget.targetName,
        reason,
        details,
      });
      setDetails('');
      closeReportModal();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Report Modal */}
      <Modal visible={Boolean(reportTarget)} transparent animationType="slide" onRequestClose={closeReportModal}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Flag size={18} color={COLORS.rose} />
                <Text style={styles.sheetTitle}>Report {reportTarget?.targetName}</Text>
              </View>
              <Pressable onPress={closeReportModal}>
                <X size={20} color={COLORS.muted} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              <Text style={styles.label}>Select reason</Text>
              {REPORT_REASONS.map((r) => {
                const active = reason === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setReason(r)}
                    style={[styles.reasonItem, active && styles.reasonItemActive]}
                  >
                    <Text style={[styles.reasonText, active && { color: COLORS.cherryDark, fontWeight: '700' }]}>
                      {r}
                    </Text>
                  </Pressable>
                );
              })}

              <Text style={styles.label}>Details (confidential to Trust & Safety)</Text>
              <TextInput
                value={details}
                onChangeText={setDetails}
                multiline
                placeholder="Describe what happened..."
                placeholderTextColor={COLORS.mutedSoft}
                style={styles.textArea}
              />

              <PrimaryButton
                title={submitting ? 'Submitting...' : 'Submit Confidential Report'}
                onPress={() => void handleSubmitReport()}
                loading={submitting}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Emergency Safety Modal */}
      <Modal
        visible={emergencyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEmergencyModalOpen(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={20} color={COLORS.rose} />
                <Text style={styles.sheetTitle}>Safety & Emergency Help</Text>
              </View>
              <Pressable onPress={() => setEmergencyModalOpen(false)}>
                <X size={20} color={COLORS.muted} />
              </Pressable>
            </View>

            <View style={styles.alertBox}>
              <AlertTriangle size={18} color={COLORS.rose} />
              <Text style={styles.alertText}>
                If you feel unsafe, leave to a well-lit public space and contact Kenya Emergency
                Services or your trusted contact immediately.
              </Text>
            </View>

            <View style={{ gap: 10, marginTop: 12 }}>
              <Pressable
                onPress={() => void Linking.openURL('tel:999')}
                style={styles.emergencyCallBtn}
              >
                <PhoneCall size={18} color={COLORS.white} />
                <Text style={styles.emergencyCallText}>Call Kenya Emergency (999 / 112)</Text>
              </Pressable>

              {userAccount?.trustedContact?.phone ? (
                <Pressable
                  onPress={() => void Linking.openURL(`tel:${userAccount.trustedContact.phone}`)}
                  style={styles.trustedBtn}
                >
                  <Phone size={16} color={COLORS.cherryDark} />
                  <Text style={styles.trustedBtnText}>
                    Call Trusted Contact: {userAccount.trustedContact.name || userAccount.trustedContact.phone}
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.trustedEmpty}>
                  <Text style={styles.trustedEmptyText}>
                    Add a trusted emergency contact inside your Profile settings for one-tap calling.
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Incoming or Active Call Sheet */}
      <Modal visible={Boolean(incomingCall || activeCall)} transparent animationType="fade">
        <View style={styles.callOverlay}>
          <View style={styles.callCard}>
            <View style={styles.callAvatar}>
              {(incomingCall?.mode || activeCall?.mode) === 'video' ? (
                <Video size={28} color={COLORS.white} />
              ) : (
                <Phone size={28} color={COLORS.white} />
              )}
            </View>
            <Text style={styles.callKicker}>
              {(incomingCall?.mode || activeCall?.mode) === 'video' ? 'CHERRY VIDEO' : 'CHERRY AUDIO'}
            </Text>
            <Text style={styles.callName}>
              {incomingCall ? incomingCall.callerName : activeCall?.calleeName}
            </Text>
            <Text style={styles.callStatus}>
              {incomingCall
                ? 'Incoming call invite...'
                : activeCall?.status === 'connected'
                ? 'Connected via Cherry Call Signaling'
                : 'Ringing...'}
            </Text>

            <View style={styles.callActions}>
              {incomingCall ? (
                <>
                  <Pressable onPress={() => void declineIncomingCall()} style={styles.declineCircle}>
                    <PhoneOff size={22} color={COLORS.white} />
                  </Pressable>
                  <Pressable onPress={() => void acceptIncomingCall()} style={styles.acceptCircle}>
                    <Phone size={22} color={COLORS.white} />
                  </Pressable>
                </>
              ) : (
                <Pressable onPress={() => void endActiveCall()} style={styles.declineCircle}>
                  <PhoneOff size={22} color={COLORS.white} />
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(25,19,22,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: 20,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700', color: COLORS.ink },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.ink, marginTop: 4 },
  reasonItem: {
    padding: 12,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  reasonItemActive: { borderColor: COLORS.cherry, backgroundColor: COLORS.cherrySoft },
  reasonText: { fontSize: 13, color: COLORS.ink },
  textArea: {
    height: 92,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 13,
    color: COLORS.ink,
  },
  alertBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: COLORS.roseSoft,
    padding: 14,
    borderRadius: RADII.md,
  },
  alertText: { flex: 1, fontSize: 13, color: COLORS.ink, lineHeight: 19 },
  emergencyCallBtn: {
    height: 48,
    borderRadius: RADII.md,
    backgroundColor: COLORS.rose,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emergencyCallText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  trustedBtn: {
    height: 46,
    borderRadius: RADII.md,
    backgroundColor: COLORS.cherrySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  trustedBtnText: { color: COLORS.cherryDark, fontSize: 13, fontWeight: '700' },
  trustedEmpty: {
    backgroundColor: COLORS.bgSoft,
    padding: 12,
    borderRadius: RADII.md,
  },
  trustedEmptyText: { fontSize: 12, color: COLORS.muted, textAlign: 'center' },
  callOverlay: {
    flex: 1,
    backgroundColor: 'rgba(18,7,14,0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  callCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 32,
    backgroundColor: '#2E1624',
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  callAvatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.cherry,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  callKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 1.5, color: '#FFB3CA' },
  callName: { fontSize: 22, fontWeight: '700', color: COLORS.white, marginTop: 6 },
  callStatus: { fontSize: 13, color: 'rgba(255,255,255,0.72)', marginTop: 6 },
  callActions: { flexDirection: 'row', gap: 28, marginTop: 28 },
  declineCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
