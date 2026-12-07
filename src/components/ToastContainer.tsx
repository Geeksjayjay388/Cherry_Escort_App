import React from 'react';
import { CheckCircle2, Info, AlertTriangle, X, XCircle } from 'lucide-react';
import { useCherry } from '../hooks/useCherry';

export function ToastContainer() {
  const { toasts, dismissToast } = useCherry();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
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
