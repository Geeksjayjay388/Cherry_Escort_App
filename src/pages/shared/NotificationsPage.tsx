import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Coins,
} from 'lucide-react';
import { useCherry } from '../../hooks/useCherry';
import { AppNotification } from '../../types';
import { formatRelativeTime } from '../../utils/format';

export function NotificationsPage() {
  const {
    firebaseUser,
    activeRole,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    navigateClient,
    navigateProvider,
  } = useCherry();

  const role: 'client' | 'provider' = activeRole === 'provider' ? 'provider' : 'client';
  const uid = firebaseUser?.uid ?? '';
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const items = useMemo(() => {
    return notifications
      .filter((n) => n.recipientId === uid)
      .filter((n) => (filter === 'unread' ? !n.read : true));
  }, [notifications, uid, filter]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.recipientId === uid && !n.read).length,
    [notifications, uid]
  );

  const handleOpen = (n: AppNotification) => {
    void markNotificationRead(n.id);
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

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 sm:space-y-7">
      <div className="rounded-[24px] border border-[#EEE6E9] bg-gradient-to-br from-white via-white to-[#FBF3F6] p-5 sm:p-7 shadow-[0_8px_28px_rgba(53,25,35,0.045)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-[17px] bg-[#F7E9ED] text-[#9F3154] flex items-center justify-center">
              <Coins className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#9F3154]">Payment activity</p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#351923] mt-0.5">
                Notifications
              </h1>
              <p className="text-sm text-[#7D7177] mt-1 tabular-nums">
                {unreadCount > 0 ? `${unreadCount} unread payment update${unreadCount > 1 ? 's' : ''}` : 'You’re all caught up'}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <div className="flex items-center gap-1 p-1.5 bg-[#F1EDEF] border border-[#EAE4E7] rounded-2xl">
              {(['all', 'unread'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`h-9 px-4 rounded-xl text-xs font-semibold capitalize transition-colors ${
                    filter === f ? 'bg-white text-[#351923] shadow-sm' : 'text-[#776A70] hover:text-[#351923]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="h-10 px-3.5 rounded-xl border border-[#E8DFE3] bg-white hover:border-[#C13F69] text-xs font-semibold text-[#5F4A52] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#9F3154]" />
                <span className="hidden sm:inline">Mark all read</span>
                <span className="sm:hidden">Read all</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-[#EEE6E9] rounded-[24px] p-12 sm:p-16 text-center space-y-3 shadow-[0_8px_28px_rgba(53,25,35,0.04)]">
          <span className="w-14 h-14 rounded-full bg-[#F7E9ED] text-[#9F3154] mx-auto flex items-center justify-center">
            <Bell className="w-6 h-6" />
          </span>
          <p className="font-display text-2xl font-semibold text-[#351923]">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </p>
          <p className="text-sm text-[#81767B] max-w-sm mx-auto leading-relaxed">
            Payment requests and escrow updates appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => {
            return (
              <div
                key={n.id}
                className={`group p-4 sm:p-5 flex items-start justify-between gap-3 sm:gap-4 rounded-[20px] border transition-all ${
                  !n.read
                    ? 'bg-white border-[#D9A4B5] shadow-[0_6px_22px_rgba(159,49,84,0.08)]'
                    : 'bg-white border-[#EEE6E9] hover:border-[#D9C4CC] shadow-[0_4px_16px_rgba(53,25,35,0.035)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleOpen(n)}
                  className="flex items-start gap-3.5 text-left min-w-0 flex-1"
                >
                  <div
                    className={`relative w-11 h-11 rounded-[15px] flex items-center justify-center shrink-0 ${
                      !n.read ? 'bg-[#F7E9ED] text-[#9F3154]' : 'bg-[#F5F2F3] text-[#776A70]'
                    }`}
                  >
                    <Coins className="w-5 h-5" />
                    {!n.read && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-white" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm leading-snug ${
                        !n.read ? 'font-semibold text-[#351923]' : 'font-medium text-[#493B41]'
                      }`}
                    >
                      {n.title}
                    </p>
                    <p className="text-[13px] text-[#756A70] mt-1.5 leading-relaxed">{n.body}</p>
                    <p className="text-[11px] text-[#92878C] mt-2 tabular-nums">
                      {formatRelativeTime(n.timestamp)}
                      {!n.read && ' · Unread'}
                    </p>
                  </div>
                </button>

                {!n.read && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className="h-8 px-3 rounded-full text-[11px] font-semibold text-[#8F294E] bg-[#F7E9ED]/70 hover:bg-[#F1DDE5] whitespace-nowrap shrink-0"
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
