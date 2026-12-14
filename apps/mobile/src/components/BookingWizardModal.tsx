import React, { useMemo, useState } from 'react';
import {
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
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import { MEETING_ARRANGEMENTS } from '../services/marketplaceData';
import type { Booking, ProviderService } from '../types';
import {
  formatCurrency,
  formatCurrencyDual,
  formatDate,
  formatTime12h,
  getPrimaryPhoto,
  getUpcomingDates,
} from '../utils/format';
import { C, CherryAvatar, triggerImpactHaptic } from './CherryUI';

const TIME_SLOTS = [
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
];

export function BookingWizardModal() {
  const insets = useSafeAreaInsets();
  const {
    bookingModalProviderId,
    closeBookingModal,
    providers,
    currency,
    submitBookingRequest,
    startOrOpenConversation,
    navigateClient,
  } = useCherry();

  const provider = useMemo(
    () => providers.find((p) => p.id === bookingModalProviderId) ?? null,
    [providers, bookingModalProviderId]
  );

  const upcomingDates = useMemo(() => getUpcomingDates(14), []);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[0]?.iso || '');
  const [selectedTime, setSelectedTime] = useState<string>('19:00');
  const [durationHours, setDurationHours] = useState<number>(2);
  const [arrangement, setArrangement] =
    useState<Booking['meetingArrangement']>('Fine Dining');
  const [venueNotes, setVenueNotes] = useState<string>('');
  const [clientNotes, setClientNotes] = useState<string>('');
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!provider) return null;

  const fallbackService: ProviderService | undefined =
    provider.startingPriceKes > 0
      ? {
          id: `companion-session-${provider.id}`,
          title: 'Companion session',
          category: 'Companionship',
          description: 'A companion session at the listed hourly rate.',
          hourlyRateKes: provider.startingPriceKes,
          minHours: 1,
        }
      : undefined;

  const availableServices: ProviderService[] =
    provider.services.length > 0
      ? provider.services
      : fallbackService
      ? [fallbackService]
      : [];

  const activeService =
    availableServices.find((s) => s.id === selectedServiceId) ?? availableServices[0];

  const hasBookingRate = Boolean(activeService && activeService.hourlyRateKes > 0);
  const effectiveDuration = Math.max(activeService?.minHours || 1, durationHours);
  const subtotalKes = (activeService?.hourlyRateKes ?? 0) * effectiveDuration;
  const platformFeeKes = Math.round(subtotalKes * 0.12);
  const totalKes = subtotalKes + platformFeeKes;
  const durations =
    provider.durations.length > 0 ? provider.durations : [1, 2, 3, 4, 6];
  const primaryPhoto = getPrimaryPhoto(provider);

  const resetAndClose = () => {
    setStep(1);
    setConfirmedBooking(null);
    setVenueNotes('');
    setClientNotes('');
    closeBookingModal();
  };

  const handleConfirm = async () => {
    if (!activeService || !hasBookingRate) return;
    triggerImpactHaptic();
    setSubmitting(true);
    try {
      const booking = await submitBookingRequest({
        providerId: provider.id,
        serviceId: activeService.id,
        date: selectedDate,
        time: selectedTime,
        durationHours: effectiveDuration,
        meetingArrangement: arrangement,
        venueNotes: venueNotes || `${provider.neighborhood} — Public hospitality lounge`,
        clientNotes,
      });
      if (booking) {
        setConfirmedBooking(booking);
        setStep(6);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={resetAndClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={resetAndClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <CherryAvatar
                uri={primaryPhoto}
                initials={provider.displayName.slice(0, 2)}
                size={42}
                borderColor="#F7D8E5"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle} numberOfLines={1}>
                  Book with {provider.displayName}
                </Text>
                <Text style={styles.headerSub} numberOfLines={1}>
                  {provider.neighborhood} · {step < 6 ? `Step ${step} of 5` : 'Request sent'}
                </Text>
              </View>
            </View>
            <Pressable onPress={resetAndClose} style={styles.closeBtn}>
              <X size={18} color={C.ink} />
            </Pressable>
          </View>

          {step < 6 && (
            <View style={styles.progressTrack}>
              {[1, 2, 3, 4, 5].map((s) => (
                <View
                  key={s}
                  style={[
                    styles.progressSeg,
                    step >= s ? { backgroundColor: C.roseBright } : null,
                  ]}
                />
              ))}
            </View>
          )}

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {/* STEP 1: SERVICE */}
            {step === 1 && (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>Select companionship experience</Text>
                {availableServices.length === 0 ? (
                  <View style={styles.emptyNotice}>
                    <Text style={styles.emptyNoticeTitle}>Hourly rate not listed yet</Text>
                    <Text style={styles.emptyNoticeBody}>
                      Send a private message to confirm availability and pricing before submitting a booking request.
                    </Text>
                  </View>
                ) : (
                  availableServices.map((srv) => {
                    const selected = activeService?.id === srv.id;
                    return (
                      <Pressable
                        key={srv.id}
                        onPress={() => {
                          setSelectedServiceId(srv.id);
                          setDurationHours(Math.max(srv.minHours, durationHours));
                        }}
                        style={[styles.serviceCard, selected && styles.serviceCardSelected]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.serviceTitle}>{srv.title}</Text>
                          <Text style={styles.serviceDesc}>{srv.description}</Text>
                          <Text style={styles.serviceMin}>Minimum {srv.minHours}h</Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={styles.servicePrice}>
                            {formatCurrency(srv.hourlyRateKes, currency)}
                          </Text>
                          <Text style={styles.servicePerHr}>/ hour</Text>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            )}

            {/* STEP 2: DATE */}
            {step === 2 && (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>Select your preferred date</Text>
                <View style={styles.dateGrid}>
                  {upcomingDates.map((d) => {
                    const selected = selectedDate === d.iso;
                    return (
                      <Pressable
                        key={d.iso}
                        onPress={() => setSelectedDate(d.iso)}
                        style={[styles.dateChip, selected && styles.dateChipSelected]}
                      >
                        <Text style={[styles.dateDayShort, selected && { color: '#FF9FBE' }]}>
                          {d.dayShort}
                        </Text>
                        <Text style={[styles.dateDayNum, selected && { color: '#FFFFFF' }]}>
                          {d.dayNum}
                        </Text>
                        <Text style={[styles.dateMonth, selected && { color: 'rgba(255,255,255,0.8)' }]}>
                          {d.monthShort}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* STEP 3: TIME */}
            {step === 3 && (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>Select start time (EAT)</Text>
                <View style={styles.timeGrid}>
                  {TIME_SLOTS.map((slot) => {
                    const selected = selectedTime === slot;
                    return (
                      <Pressable
                        key={slot}
                        onPress={() => setSelectedTime(slot)}
                        style={[styles.timeChip, selected && styles.timeChipSelected]}
                      >
                        <Clock size={14} color={selected ? '#FFFFFF' : C.roseDark} />
                        <Text style={[styles.timeText, selected && { color: '#FFFFFF' }]}>
                          {formatTime12h(slot)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* STEP 4: DURATION & ARRANGEMENT */}
            {step === 4 && (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>Duration &amp; meeting arrangement</Text>

                <Text style={styles.label}>Duration (hours)</Text>
                <View style={styles.chipRow}>
                  {durations.map((hrs) => {
                    const disabled = hrs < (activeService?.minHours ?? 1);
                    const selected = effectiveDuration === hrs;
                    return (
                      <Pressable
                        key={hrs}
                        disabled={disabled}
                        onPress={() => setDurationHours(hrs)}
                        style={[
                          styles.durChip,
                          selected && styles.durChipSelected,
                          disabled && { opacity: 0.4 },
                        ]}
                      >
                        <Text style={[styles.durText, selected && { color: '#FFFFFF' }]}>
                          {hrs} {hrs === 1 ? 'hr' : 'hrs'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Meeting setting</Text>
                <View style={styles.chipWrap}>
                  {MEETING_ARRANGEMENTS.map((arr) => {
                    const selected = arrangement === arr;
                    return (
                      <Pressable
                        key={arr}
                        onPress={() => setArrangement(arr)}
                        style={[styles.arrChip, selected && styles.arrChipSelected]}
                      >
                        <Text style={[styles.arrText, selected && { color: C.roseDark, fontWeight: '700' }]}>
                          {arr}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.label}>Hospitality venue / area</Text>
                <TextInput
                  value={venueNotes}
                  onChangeText={setVenueNotes}
                  placeholder={`e.g. Kempinski Lounge, ${provider.neighborhood}`}
                  placeholderTextColor="#9A8991"
                  style={styles.input}
                />

                <Text style={styles.label}>Preferences or dress code note (optional)</Text>
                <TextInput
                  value={clientNotes}
                  onChangeText={setClientNotes}
                  placeholder="Share event context or greeting preferences..."
                  placeholderTextColor="#9A8991"
                  multiline
                  numberOfLines={2}
                  textAlignVertical="top"
                  style={styles.textarea}
                />
              </View>
            )}

            {/* STEP 5: REVIEW & TOTAL */}
            {step === 5 && (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>Review booking &amp; fee summary</Text>

                <View style={styles.summaryBox}>
                  <SummaryRow label="Companion" value={provider.displayName} />
                  <SummaryRow label="Experience" value={activeService?.title || 'Companion session'} />
                  <SummaryRow label="Date & Time" value={`${formatDate(selectedDate)} · ${formatTime12h(selectedTime)}`} />
                  <SummaryRow label="Duration" value={`${effectiveDuration} hours`} />
                  <SummaryRow label="Setting" value={arrangement} />
                  <View style={styles.divider} />
                  <SummaryRow label="Companion rate" value={formatCurrency(subtotalKes, currency)} />
                  <SummaryRow label="Platform trust fee (12%)" value={formatCurrency(platformFeeKes, currency)} />
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Estimated Total</Text>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.totalValue}>{formatCurrency(totalKes, currency)}</Text>
                      <Text style={styles.dualValue}>{formatCurrencyDual(totalKes, currency)}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.policyNotice}>
                  <ShieldCheck size={16} color={C.emerald} />
                  <Text style={styles.policyNoticeText}>
                    Live safety location sharing activates automatically for confirmed bookings. Sending a request incurs no immediate charge.
                  </Text>
                </View>
              </View>
            )}

            {/* STEP 6: CONFIRMATION RECEIPT */}
            {step === 6 && confirmedBooking && (
              <View style={styles.confirmBox}>
                <View style={styles.confirmIconCircle}>
                  <CheckCircle2 size={32} color={C.emerald} />
                </View>
                <Text style={styles.confirmTitle}>Booking Request Sent!</Text>
                <Text style={styles.confirmRef}>Reference {confirmedBooking.referenceCode}</Text>
                <Text style={styles.confirmDesc}>
                  {provider.displayName} has been notified and will review your request for{' '}
                  {formatDate(confirmedBooking.date)} at {formatTime12h(confirmedBooking.time)}.
                </Text>

                <View style={styles.confirmActions}>
                  <Pressable
                    onPress={() => {
                      resetAndClose();
                      void startOrOpenConversation(
                        provider.id,
                        `Hi ${provider.displayName.split(' ')[0]}, I just submitted booking request ${confirmedBooking.referenceCode}.`
                      );
                    }}
                    style={styles.confirmPrimaryBtn}
                  >
                    <MessageCircle size={16} color="#FFFFFF" />
                    <Text style={styles.confirmPrimaryText}>Open Chat with {provider.displayName.split(' ')[0]}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      resetAndClose();
                      navigateClient('bookings');
                    }}
                    style={styles.confirmSecondaryBtn}
                  >
                    <Calendar size={15} color={C.ink} />
                    <Text style={styles.confirmSecondaryText}>View in My Bookings</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Footer Navigation */}
          {step < 6 && (
            <View style={styles.footer}>
              {step > 1 ? (
                <Pressable onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)} style={styles.backBtn}>
                  <Text style={styles.backBtnText}>Back</Text>
                </Pressable>
              ) : (
                <Pressable onPress={resetAndClose} style={styles.backBtn}>
                  <Text style={styles.backBtnText}>Cancel</Text>
                </Pressable>
              )}

              {step < 5 ? (
                <Pressable
                  disabled={step === 1 && !hasBookingRate}
                  onPress={() => {
                    triggerImpactHaptic();
                    setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5);
                  }}
                  style={[styles.nextBtn, step === 1 && !hasBookingRate && { opacity: 0.45 }]}
                >
                  <Text style={styles.nextBtnText}>Continue</Text>
                </Pressable>
              ) : (
                <Pressable
                  disabled={submitting}
                  onPress={() => void handleConfirm()}
                  style={[styles.nextBtn, submitting && { opacity: 0.55 }]}
                >
                  <Check size={16} color="#FFFFFF" />
                  <Text style={styles.nextBtnText}>
                    {submitting ? 'Submitting...' : 'Send Booking Request'}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(37, 19, 31, 0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: C.inkDark,
  },
  headerSub: {
    fontSize: 12,
    color: C.muted,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: '#FFF9FA',
  },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#EDE0E6',
  },
  body: {
    padding: 18,
    paddingBottom: 24,
  },
  stepSection: {
    gap: 12,
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: C.inkDark,
    marginBottom: 4,
  },
  emptyNotice: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FDE68A',
    backgroundColor: '#FFFBEB',
    padding: 14,
    gap: 6,
  },
  emptyNoticeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#92400E',
  },
  emptyNoticeBody: {
    fontSize: 12.5,
    color: '#78350F',
    lineHeight: 18,
  },
  serviceCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  serviceCardSelected: {
    borderColor: C.roseBright,
    backgroundColor: '#FFF5F8',
  },
  serviceTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  serviceDesc: {
    fontSize: 12,
    color: C.muted,
    marginTop: 3,
    lineHeight: 17,
  },
  serviceMin: {
    fontSize: 11,
    fontWeight: '600',
    color: C.roseButton,
    marginTop: 6,
  },
  servicePrice: {
    fontSize: 15,
    fontWeight: '700',
    color: C.inkDark,
    fontVariant: ['tabular-nums'],
  },
  servicePerHr: {
    fontSize: 10.5,
    color: C.muted,
  },
  dateGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dateChip: {
    width: '23%',
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  dateChipSelected: {
    backgroundColor: C.inkDark,
    borderColor: C.inkDark,
  },
  dateDayShort: {
    fontSize: 10,
    fontWeight: '700',
    color: C.muted,
  },
  dateDayNum: {
    fontSize: 18,
    fontWeight: '800',
    color: C.inkDark,
    marginVertical: 2,
  },
  dateMonth: {
    fontSize: 10,
    color: C.muted,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  timeChip: {
    width: '48%',
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  timeChipSelected: {
    backgroundColor: C.roseButton,
    borderColor: C.roseButton,
  },
  timeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: C.inkDark,
    marginTop: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  durChip: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  durChipSelected: {
    backgroundColor: C.inkDark,
    borderColor: C.inkDark,
  },
  durText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  arrChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  arrChipSelected: {
    borderColor: C.roseBright,
    backgroundColor: '#FCE7EF',
  },
  arrText: {
    fontSize: 12,
    color: C.ink2,
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    fontSize: 13.5,
    color: C.inkDark,
    backgroundColor: '#FFFDFD',
  },
  textarea: {
    minHeight: 74,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    fontSize: 13.5,
    color: C.inkDark,
    backgroundColor: '#FFFDFD',
  },
  summaryBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFF8FB',
    padding: 16,
    gap: 10,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryLabel: {
    fontSize: 12.5,
    color: C.muted,
  },
  summaryValue: {
    fontSize: 12.5,
    fontWeight: '600',
    color: C.inkDark,
    textAlign: 'right',
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 2,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: C.inkDark,
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
    color: C.roseDark,
    fontVariant: ['tabular-nums'],
  },
  dualValue: {
    fontSize: 11,
    color: C.muted,
  },
  policyNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 12,
  },
  policyNoticeText: {
    flex: 1,
    fontSize: 11.5,
    color: '#065F46',
    lineHeight: 17,
  },
  confirmBox: {
    alignItems: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  confirmIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: C.inkDark,
  },
  confirmRef: {
    fontSize: 13,
    fontWeight: '700',
    color: C.roseDark,
    backgroundColor: '#FCE7EF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 99,
  },
  confirmDesc: {
    fontSize: 13,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  confirmActions: {
    width: '100%',
    gap: 10,
    marginTop: 12,
  },
  confirmPrimaryBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  confirmSecondaryBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmSecondaryText: {
    color: C.inkDark,
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  backBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: C.inkDark,
  },
  nextBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: C.roseButton,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  nextBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
