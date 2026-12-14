import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Calendar, Clock, MapPin, ShieldCheck, X } from 'lucide-react-native';
import { Booking } from '../types';
import { COLORS, RADII } from '../theme/tokens';
import { MEETING_ARRANGEMENTS } from '../services/marketplaceData';
import { useCherry } from '../context/useCherry';
import { formatCurrency, getUpcomingDates } from '../utils/format';
import { PrimaryButton } from './CherryUI';

const TIME_SLOTS = ['12:00', '14:00', '16:00', '18:00', '19:30', '21:00'];

export function BookingWizardModal() {
  const {
    bookingModalProviderId,
    closeBookingModal,
    providers,
    currency,
    submitBookingRequest,
    navigateClient,
  } = useCherry();

  const provider = providers.find((p) => p.id === bookingModalProviderId) ?? null;
  const dates = useMemo(() => getUpcomingDates(10), []);

  const fallbackService = useMemo(() => {
    if (!provider) return null;
    if (provider.services.length > 0) return provider.services[0];
    if (provider.startingPriceKes > 0) {
      return {
        id: `companion-session-${provider.id}`,
        title: 'Companion session',
        category: 'Companionship',
        description: 'Social companionship at the listed hourly rate.',
        hourlyRateKes: provider.startingPriceKes,
        minHours: 1,
      };
    }
    return null;
  }, [provider]);

  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [date, setDate] = useState(dates[0]?.iso ?? '');
  const [time, setTime] = useState('19:30');
  const [durationHours, setDurationHours] = useState(2);
  const [arrangement, setArrangement] = useState<Booking['meetingArrangement']>('Fine Dining');
  const [venueNotes, setVenueNotes] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (fallbackService) {
      setSelectedServiceId(fallbackService.id);
      setDurationHours(Math.max(1, fallbackService.minHours || 2));
    }
  }, [fallbackService?.id]);

  if (!provider) return null;

  const activeService =
    provider.services.find((s) => s.id === selectedServiceId) ?? fallbackService;

  const subtotal = (activeService?.hourlyRateKes ?? 0) * durationHours;
  const fee = Math.round(subtotal * 0.12);
  const total = subtotal + fee;

  const handleSubmit = async () => {
    if (!activeService) return;
    setSubmitting(true);
    try {
      const created = await submitBookingRequest({
        providerId: provider.id,
        serviceId: activeService.id,
        date,
        time,
        durationHours,
        meetingArrangement: arrangement,
        venueNotes,
        clientNotes,
      });
      if (created) {
        closeBookingModal();
        navigateClient('bookings');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible animationType="slide" transparent onRequestClose={closeBookingModal}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>REQUEST BOOKING</Text>
              <Text style={styles.title}>Book {provider.displayName}</Text>
            </View>
            <Pressable onPress={closeBookingModal} style={styles.closeBtn}>
              <X size={18} color={COLORS.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scroll}>
            {provider.services.length > 0 && (
              <>
                <Text style={styles.label}>Select Service</Text>
                <View style={{ gap: 8 }}>
                  {provider.services.map((srv) => {
                    const active = activeService?.id === srv.id;
                    return (
                      <Pressable
                        key={srv.id}
                        onPress={() => {
                          setSelectedServiceId(srv.id);
                          setDurationHours(Math.max(durationHours, srv.minHours || 1));
                        }}
                        style={[styles.serviceRow, active && styles.serviceRowActive]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.serviceTitle}>{srv.title}</Text>
                          <Text style={styles.serviceMeta}>
                            Min {srv.minHours}h · {srv.category}
                          </Text>
                        </View>
                        <Text style={styles.servicePrice}>
                          {formatCurrency(srv.hourlyRateKes, currency)}/hr
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={styles.label}>Date</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {dates.map((d) => {
                const active = date === d.iso;
                return (
                  <Pressable
                    key={d.iso}
                    onPress={() => setDate(d.iso)}
                    style={[styles.dateChip, active && styles.dateChipActive]}
                  >
                    <Text style={[styles.dateShort, active && { color: COLORS.white }]}>
                      {d.dayShort}
                    </Text>
                    <Text style={[styles.dateNum, active && { color: COLORS.white }]}>
                      {d.dayNum}
                    </Text>
                    <Text style={[styles.dateShort, active && { color: COLORS.white }]}>
                      {d.monthShort}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Start Time</Text>
            <View style={styles.chipWrap}>
              {TIME_SLOTS.map((slot) => {
                const active = time === slot;
                return (
                  <Pressable
                    key={slot}
                    onPress={() => setTime(slot)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Clock size={12} color={active ? COLORS.white : COLORS.muted} />
                    <Text style={[styles.chipText, active && { color: COLORS.white }]}>{slot}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Duration (hours)</Text>
            <View style={styles.chipWrap}>
              {[1, 2, 3, 4, 6, 8].map((hrs) => {
                const active = durationHours === hrs;
                return (
                  <Pressable
                    key={hrs}
                    onPress={() => setDurationHours(hrs)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && { color: COLORS.white }]}>{hrs}h</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Meeting Setting</Text>
            <View style={styles.chipWrap}>
              {MEETING_ARRANGEMENTS.map((arr) => {
                const active = arrangement === arr;
                return (
                  <Pressable
                    key={arr}
                    onPress={() => setArrangement(arr)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && { color: COLORS.white }]}>{arr}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Preferred Venue / Area</Text>
            <TextInput
              value={venueNotes}
              onChangeText={setVenueNotes}
              placeholder={`${provider.neighborhood} hotel lounge or restaurant`}
              placeholderTextColor={COLORS.mutedSoft}
              style={styles.input}
            />

            <Text style={styles.label}>Notes for {provider.displayName}</Text>
            <TextInput
              value={clientNotes}
              onChangeText={setClientNotes}
              multiline
              placeholder="Dress code, plans, or introduction..."
              placeholderTextColor={COLORS.mutedSoft}
              style={[styles.input, { height: 76, textAlignVertical: 'top', paddingTop: 10 }]}
            />

            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Subtotal ({durationHours}h)
                </Text>
                <Text style={styles.summaryVal}>{formatCurrency(subtotal, currency)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Cherry Safety & Escrow Fee (12%)</Text>
                <Text style={styles.summaryVal}>{formatCurrency(fee, currency)}</Text>
              </View>
              <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                <Text style={styles.summaryTotalLabel}>Estimated Total</Text>
                <Text style={styles.summaryTotalVal}>{formatCurrency(total, currency)}</Text>
              </View>
              <View style={styles.locationNote}>
                <ShieldCheck size={14} color={COLORS.emerald} />
                <Text style={styles.locationNoteText}>
                  Mutual live safety location check-in activates automatically on active bookings.
                </Text>
              </View>
            </View>

            <PrimaryButton
              title={submitting ? 'Sending Request...' : 'Send Booking Request'}
              onPress={() => void handleSubmit()}
              loading={submitting}
              disabled={!activeService}
              icon={<Calendar size={16} color={COLORS.white} />}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25,19,22,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    maxHeight: '92%',
    paddingTop: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  kicker: { fontSize: 10, fontWeight: '800', color: COLORS.cherry, letterSpacing: 1.2 },
  title: { fontSize: 20, fontWeight: '700', color: COLORS.ink },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.bgSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 20, gap: 10, paddingBottom: 40 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.ink, marginTop: 6 },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  serviceRowActive: { borderColor: COLORS.cherry, backgroundColor: COLORS.bgSoft },
  serviceTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  serviceMeta: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  servicePrice: { fontSize: 13, fontWeight: '800', color: COLORS.cherryDark },
  dateChip: {
    width: 58,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  dateChipActive: { backgroundColor: COLORS.cherry, borderColor: COLORS.cherry },
  dateShort: { fontSize: 10, fontWeight: '600', color: COLORS.muted },
  dateNum: { fontSize: 16, fontWeight: '800', color: COLORS.ink, marginVertical: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  chipActive: { backgroundColor: COLORS.cherry, borderColor: COLORS.cherry },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  input: {
    height: 44,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.ink,
    backgroundColor: '#FFFCFD',
  },
  summaryBox: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: COLORS.cherryBorder,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 12, color: COLORS.muted },
  summaryVal: { fontSize: 12, fontWeight: '600', color: COLORS.ink },
  summaryTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.cherryBorder,
    paddingTop: 8,
    marginTop: 2,
  },
  summaryTotalLabel: { fontSize: 14, fontWeight: '700', color: COLORS.ink },
  summaryTotalVal: { fontSize: 15, fontWeight: '800', color: COLORS.cherryDark },
  locationNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  locationNoteText: { flex: 1, fontSize: 11, color: COLORS.emerald, fontWeight: '600' },
});
