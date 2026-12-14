import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, CheckCheck } from 'lucide-react-native';
import { COLORS, RADII } from '../../theme/tokens';
import { useCherry } from '../../context/useCherry';
import { formatRelativeTime } from '../../utils/format';

export function NotificationsScreen() {
  const {
    notifications,
    activeRole,
    markNotificationRead,
    markAllNotificationsRead,
    navigateClient,
    navigateProvider,
  } = useCherry();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleOpen = (n: (typeof notifications)[number]) => {
    void markNotificationRead(n.id);
    if (n.relatedConversationId) {
      if (activeRole === 'provider') {
        navigateProvider('messages', { conversationId: n.relatedConversationId });
      } else {
        navigateClient('messages', { conversationId: n.relatedConversationId });
      }
    } else if (n.relatedBookingId) {
      if (activeRole === 'provider') navigateProvider('bookings');
      else navigateClient('bookings');
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Notifications</Text>
        {unreadCount > 0 && (
          <Pressable onPress={() => void markAllNotificationsRead()} style={styles.markBtn}>
            <CheckCheck size={14} color={COLORS.cherryDark} />
            <Text style={styles.markText}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      {notifications.length === 0 ? (
        <View style={styles.emptyBox}>
          <Bell size={24} color={COLORS.cherry} />
          <Text style={styles.emptyText}>No notifications yet.</Text>
        </View>
      ) : (
        notifications.map((n) => (
          <Pressable
            key={n.id}
            onPress={() => handleOpen(n)}
            style={[styles.card, !n.read && styles.cardUnread]}
          >
            <View style={styles.topRow}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {n.title}
              </Text>
              <Text style={styles.time}>{formatRelativeTime(n.timestamp)}</Text>
            </View>
            <Text style={styles.body}>{n.body}</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.ink },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.cherrySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  markText: { fontSize: 11, fontWeight: '700', color: COLORS.cherryDark },
  emptyBox: {
    backgroundColor: COLORS.white,
    padding: 28,
    borderRadius: RADII.lg,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontSize: 13, color: COLORS.muted },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  cardUnread: { borderColor: COLORS.cherry, backgroundColor: COLORS.bgSoft },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.ink, flex: 1 },
  time: { fontSize: 11, color: COLORS.muted },
  body: { fontSize: 12, color: COLORS.muted, lineHeight: 18 },
});
