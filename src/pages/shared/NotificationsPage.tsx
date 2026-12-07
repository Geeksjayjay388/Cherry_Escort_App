import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  MessageCircle,
  XCircle,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { AppNotification } from '../../types';
import { formatRelativeTime } from '../../utils/format';

export function NotificationsPage() {
  const {
    state,
    activeClient,
    activeProvider,
    markNotificationRead,
    markAllNotificationsRead,
    navigateClient,
    navigateProvider,
  } = useCherry();

  const role: 'client' | 'provider' = state.activeRole === 'provider' ? 'provider' : 'client';
  const recipientId = role === 'provider' ? activeProvider.id : activeClient.id;
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    return state.notifications
      .filter((n) => n.recipientRole === role && n.recipientId === recipientId)
      .filter((n) => (filter === 'unread' ? !n.read : true));
  }, [state.notifications, role, recipientId, filter]);

  const unreadCount = useMemo(
    () =>
      state.notifications.filter(
        (n) => n.recipientRole === role && n.recipientId === recipientId && !n.read
      ).length,
    [state.notifications, role, recipientId]
  );

  const handleOpen = (n: AppNotification) => {
    markNotificationRead(n.id);
    if (n.relatedConversationId) {
      if (role === 'client') navigateClient('messages', { conversationId: n.relatedConversationId });
      else navigateProvider('messages', { conversationId: n.relatedConversationId });
      return;
    }
    if (n.relatedBookingId) {
      if (role === 'client') navigateClient('bookings');
      else if (n.type === 'booking_request') navigateProvider('requests');
      else navigateProvider('bookings');
      return;
    }
    if (n.type === 'verification' && role === 'provider') {
      navigateProvider('profile');
    }
  };

  const getIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'booking_accepted':
      case 'booking_confirmed':
      case 'booking_completed':
      case 'booking_request':
      case 'booking_reminder':
        return CalendarCheck;
      case 'booking_rejected':
      case 'booking_cancelled':
        return XCircle;
      case 'message':
        return MessageCircle;
      case 'payment':
        return CreditCard;
      case 'verification':
        return BadgeCheck;
      default:
        return Bell;
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#25131F]">
            Notifications
          </h1>
          <p className="text-sm text-[#6B5362] mt-1 tabular-nums">
            {unreadCount > 0 ? `${unreadCount} unread update${unreadCount > 1 ? 's' : ''}` : 'All caught up'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#EFE0E7] rounded-xl">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`h-8 px-3 rounded-lg text-xs font-medium capitalize transition-colors ${
                  filter === f ? 'bg-[#25131F] text-white' : 'text-[#6B5362] hover:text-[#25131F]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead(role)}
              className="h-10 px-3.5 rounded-xl border border-[#EFE0E7] bg-white hover:border-[#F42E85] text-xs font-semibold text-[#25131F] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#F42E85]" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl p-12 text-center space-y-2">
          <Bell className="w-7 h-7 text-[#D91F55] mx-auto" />
          <p className="font-display text-xl font-semibold text-[#25131F]">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </p>
          <p className="text-xs text-[#6B5362]">
            Booking status changes, messages, reminders, and simulated payment updates appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#EFE0E7] rounded-2xl divide-y divide-[#EFE0E7]">
          {items.map((n) => {
            const Icon = getIcon(n.type);
            const isAlert = n.type === 'booking_rejected' || n.type === 'booking_cancelled';
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl ${
                  !n.read ? 'bg-[#FFF8FB]' : 'bg-white hover:bg-[#FFF8FB]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpen(n)}
                  className="flex items-start gap-3.5 text-left min-w-0 flex-1"
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isAlert
                        ? 'bg-rose-50 text-[#D91F55]'
                        : !n.read
                        ? 'bg-[#FCE7EF] text-[#D91F55]'
                        : 'bg-[#F6EFF3] text-[#6B5362]'
                    }`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm leading-snug ${!n.read ? 'font-semibold text-[#25131F]' : 'font-medium text-[#25131F]'}`}>
                      {n.title}
                    </p>
                    <p className="text-xs text-[#6B5362] mt-1 leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-[#8A7280] mt-1.5 tabular-nums">
                      {formatRelativeTime(n.timestamp)}
                      {!n.read && ' · Unread'}
                    </p>
                  </div>
                </button>

                {!n.read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="h-8 px-2.5 rounded-lg text-[11px] font-semibold text-[#D91F55] hover:bg-[#FCE7EF] whitespace-nowrap shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
