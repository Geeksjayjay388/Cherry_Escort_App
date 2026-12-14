import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  BadgeCheck,
  Bell,
  Calendar,
  CheckCheck,
  ChevronLeft,
  Clock,
  DollarSign,
  MessageCircle,
  XCircle,
} from 'lucide-react-native';
import { useCherry } from '../context/MobileCherryContext';
import type { AppNotification } from '../types';
import { formatRelativeTime } from '../utils/format';
import { C } from '../components/CherryUI';

export function NotificationsScreen() {
  const {
    activeRole,
    firebaseUser,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    navigateClient,
    navigateProvider,
    goBack,
  } = useCherry();

  const uid = firebaseUser?.uid;
  const roleFilter = activeRole === 'provider' ? 'provider' : 'client';
  const myNotifications = notifications.filter(
    (n) => n.recipientRole === roleFilter && n.recipientId === uid
  );
  const unreadCount = myNotifications.filter((n) => !n.read).length;

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'booking_accepted':
      case 'booking_confirmed':
      case 'booking_completed':
        return <Calendar size={18} color="#059669" />;
      case 'booking_rejected':
      case 'booking_cancelled':
        return <XCircle size={18} color="#E11D48" />;
      case 'message':
        return <MessageCircle size={18} color={C.roseDark} />;
      case 'payment':
        return <DollarSign size={18} color="#D97706" />;
      case 'verification':
        return <BadgeCheck size={18} color="#0284C7" />;
      default:
        return <Clock size={18} color={C.roseButton} />;
    }
  };

  const handleTap = (n: AppNotification) => {
    void markNotificationRead(n.id);
    if (n.relatedConversationId) {
      if (roleFilter === 'provider') {
        navigateProvider('messages', { conversationId: n.relatedConversationId });
      } else {
        navigateClient('messages', { conversationId: n.relatedConversationId });
      }
      return;
    }
    if (n.relatedBookingId) {
      if (roleFilter === 'provider') {
        navigateProvider(n.type === 'booking_request' ? 'requests' : 'bookings');
      } else {
        navigateClient('bookings');
      }
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Pressable onPress={() => goBack('home')} style={styles.backRow}>
        <ChevronLeft size={16} color={C.muted} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'You are all caught up'}
          </Text>
        </View>
        {unreadCount > 0 && (
          <Pressable onPress={() => void markAllNotificationsRead()} style={styles.markAllBtn}>
            <CheckCheck size={14} color={C.inkDark} />
            <Text style={styles.markAllText}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      {myNotifications.length === 0 ? (
        <View style={styles.emptyCard}>
          <Bell size={28} color={C.roseButton} />
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptyDesc}>
            Booking updates, chat messages, and verification status changes will appear here.
          </Text>
        </View>
      ) : (
        <View style={styles.listCard}>
          {myNotifications.map((n, index) => (
            <Pressable
              key={n.id}
              onPress={() => handleTap(n)}
              style={[
                styles.itemRow,
                !n.read && styles.itemRowUnread,
                index > 0 && styles.itemDivider,
              ]}
            >
              <View style={styles.iconBox}>{getIcon(n.type)}</View>
              <View style={{ flex: 1 }}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemTitle}>{n.title}</Text>
                  <Text style={styles.itemTime}>{formatRelativeTime(n.timestamp)}</Text>
                </View>
                <Text style={styles.itemBody}>{n.body}</Text>
              </View>
              {!n.read && <View style={styles.unreadDot} />}
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 110,
    gap: 12,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.muted,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: C.inkDark,
  },
  subtitle: {
    fontSize: 12.5,
    color: C.muted,
    marginTop: 2,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: '#FFFFFF',
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.inkDark,
  },
  emptyCard: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    padding: 36,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: C.inkDark,
  },
  emptyDesc: {
    fontSize: 12.5,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  listCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  itemRowUnread: {
    backgroundColor: 'rgba(252, 231, 239, 0.35)',
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF8FB',
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: C.inkDark,
  },
  itemTime: {
    fontSize: 11,
    color: C.muted,
  },
  itemBody: {
    fontSize: 12.5,
    color: C.ink2,
    marginTop: 3,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: C.roseBright,
    marginTop: 6,
  },
});
