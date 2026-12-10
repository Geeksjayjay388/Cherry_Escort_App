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
      className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] lg:bottom-4 right-3 left-3 sm:left-auto sm:right-4 sm:w-[min(22rem,calc(100vw-2rem))] z-50 flex max-h-[42dvh] flex-col gap-1.5 overflow-y-auto pointer-events-none"
      aria-live="polite"
    >
      {liveNotificationBanner && (
        <div className="pointer-events-auto flex items-center gap-2.5 bg-[#25131F] text-white border border-[#F42E85]/35 rounded-xl px-3 py-2.5 shadow-lg shadow-[#25131F]/10">
          <div className="w-7 h-7 rounded-full bg-[#F42E85] text-white flex items-center justify-center shrink-0">
            <BellRing className="w-3.5 h-3.5" />
          </div>
          <button
            type="button"
            onClick={handleOpenLiveBanner}
            className="min-w-0 flex-1 text-left"
          >
            <p className="text-[10px] font-semibold text-[#FF8DB7]">Live alert · Tap to view</p>
            <p className="text-xs font-semibold leading-snug line-clamp-1">{liveNotificationBanner.title}</p>
            <p className="text-[11px] text-white/80 mt-0.5 line-clamp-1">
              {liveNotificationBanner.body}
            </p>
          </button>
          <button
            type="button"
            onClick={dismissLiveNotificationBanner}
            className="min-w-8 min-h-8 flex items-center justify-center text-white/60 hover:text-white rounded-full transition-colors shrink-0"
            aria-label="Dismiss alert"
          >
            <X className="w-3.5 h-3.5" />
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
            className="pointer-events-auto flex items-center gap-2.5 bg-white border border-[#EFE0E7] rounded-xl px-3 py-2 shadow-md shadow-[#25131F]/8"
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#25131F] leading-snug line-clamp-1">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-[#6B5362] mt-0.5 leading-snug line-clamp-1">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="min-w-8 min-h-8 flex items-center justify-center text-[#6B5362] hover:text-[#25131F] rounded-full transition-colors shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
