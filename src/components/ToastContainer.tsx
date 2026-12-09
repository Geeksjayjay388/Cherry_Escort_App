import React, { useEffect } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useCherry } from '../hooks/useCherry';

export function ToastContainer() {
  const {
    toasts,
    dismissToast,
    liveNotificationBanner,
    dismissLiveNotificationBanner,
    markNotificationRead,
    activeRole,
    navigateClient,
    navigateProvider,
  } = useCherry();

  useEffect(() => {
    if (!liveNotificationBanner) return;
    const timer = window.setTimeout(() => {
      dismissLiveNotificationBanner();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [liveNotificationBanner, dismissLiveNotificationBanner]);

  const handleOpenLiveBanner = () => {
    if (!liveNotificationBanner) return;
    const n = liveNotificationBanner;
    dismissLiveNotificationBanner();
    void markNotificationRead(n.id);
    if (n.relatedConversationId) {
      if (activeRole === 'provider') {
        navigateProvider('messages', { conversationId: n.relatedConversationId });
      } else {
        navigateClient('messages', { conversationId: n.relatedConversationId });
      }
      return;
    }
    if (n.relatedBookingId) {
      if (activeRole === 'provider') {
        navigateProvider(n.type === 'booking_request' ? 'requests' : 'bookings');
      } else {
        navigateClient('bookings');
      }
      return;
    }
    if (activeRole === 'provider') navigateProvider('notifications');
    else navigateClient('notifications');
  };

  if (toasts.length === 0 && !liveNotificationBanner) return null;

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      {liveNotificationBanner && (
        <div className="pointer-events-auto flex items-start gap-3 bg-[#25131F] text-white border border-[#F42E85]/50 rounded-2xl px-4 py-3.5 shadow-xl">
          <div className="w-8 h-8 rounded-full bg-[#F42E85] text-white flex items-center justify-center shrink-0 mt-0.5">
            <BellRing className="w-4 h-4" />
          </div>
          <button
            type="button"
            onClick={handleOpenLiveBanner}
            className="min-w-0 flex-1 text-left"
          >
            <p className="text-[11px] font-semibold text-[#FF8DB7]">Live alert · Tap to view</p>
            <p className="text-sm font-semibold leading-snug">{liveNotificationBanner.title}</p>
            <p className="text-xs text-white/80 mt-0.5 line-clamp-2">
              {liveNotificationBanner.body}
            </p>
          </button>
          <button
            type="button"
            onClick={dismissLiveNotificationBanner}
            className="text-white/60 hover:text-white p-1 -mr-1 rounded-md transition-colors"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {toasts.map((toast) => {
        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'warning'
            ? AlertTriangle
            : toast.variant === 'error'
            ? XCircle
            : Info;
        const iconColor =
          toast.variant === 'success'
            ? 'text-emerald-600'
            : toast.variant === 'warning'
            ? 'text-amber-600'
            : toast.variant === 'error'
            ? 'text-[#D91F55]'
            : 'text-[#F42E85]';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-[#EFE0E7] rounded-xl px-4 py-3 shadow-lg shadow-[#25131F]/10"
          >
            <Icon className={`w-4.5 h-4.5 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#25131F] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#6B5362] mt-0.5 leading-relaxed">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-[#6B5362] hover:text-[#25131F] p-1 -mr-1 rounded-md transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
