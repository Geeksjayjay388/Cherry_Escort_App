import { BookingStatus, CurrencyCode, ProviderProfile } from '../types';

export const KES_PER_USD = 129;

export function formatCurrency(kesAmount: number, currency: CurrencyCode = 'KES'): string {
  const safeAmount = Number.isFinite(kesAmount) ? kesAmount : 0;
  if (currency === 'USD') {
    const usd = Math.round(safeAmount / KES_PER_USD);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(usd);
  }
  return `KSh ${Math.round(safeAmount).toLocaleString('en-US')}`;
}

export function formatCurrencyDual(kesAmount: number, primary: CurrencyCode = 'KES'): string {
  const main = formatCurrency(kesAmount, primary);
  const alt = formatCurrency(kesAmount, primary === 'KES' ? 'USD' : 'KES');
  return `${main} (${alt})`;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.3, Number((R * c).toFixed(1)));
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime12h(time24: string): string {
  if (!time24) return '';
  const [hStr, mStr = '00'] = time24.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}

export function formatMessageClock(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Just now';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateRefCode(): string {
  const num = Math.floor(10000 + Math.random() * 90000);
  return `CHR-${num}`;
}

export function getPrimaryPhoto(provider: ProviderProfile): string | undefined {
  const primary = provider.photos.find((p) => p.isPrimary);
  return primary?.url ?? provider.photos[0]?.url;
}

export function calculateProfileCompletion(provider: ProviderProfile): {
  percent: number;
  missing: string[];
} {
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(provider.displayName.trim()), label: 'Display name' },
    { ok: provider.photos.length >= 1, label: 'At least 1 photo' },
    { ok: provider.photos.length >= 2, label: 'Gallery photo (2+)' },
    { ok: provider.fullBio.trim().length >= 80, label: 'Detailed biography' },
    { ok: provider.services.length >= 2, label: 'At least 2 services' },
    { ok: provider.languages.length >= 1, label: 'Languages spoken' },
    { ok: provider.serviceAreas.length >= 1, label: 'Service areas' },
    { ok: provider.boundaries.length >= 2, label: 'Service boundaries' },
    { ok: provider.availability.some((a) => a.enabled), label: 'Weekly availability' },
    { ok: provider.verificationStatus === 'verified', label: 'Identity verification' },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; textClass: string; subtleBg: string; description: string }
> = {
  pending: {
    label: 'Pending review',
    textClass: 'text-amber-700',
    subtleBg: 'bg-amber-50',
    description: 'Awaiting companion confirmation.',
  },
  accepted: {
    label: 'Accepted',
    textClass: 'text-[#D91F55]',
    subtleBg: 'bg-[#FCE7EF]',
    description: 'Companion accepted your request.',
  },
  confirmed: {
    label: 'Confirmed',
    textClass: 'text-emerald-700',
    subtleBg: 'bg-emerald-50',
    description: 'Scheduled and confirmed by both parties.',
  },
  in_progress: {
    label: 'In progress',
    textClass: 'text-[#F42E85]',
    subtleBg: 'bg-[#FCE7EF]',
    description: 'Active engagement currently underway.',
  },
  completed: {
    label: 'Completed',
    textClass: 'text-[#25131F]',
    subtleBg: 'bg-[#F6EEF2]',
    description: 'Engagement concluded successfully.',
  },
  rejected: {
    label: 'Declined',
    textClass: 'text-rose-700',
    subtleBg: 'bg-rose-50',
    description: 'Companion was unable to accommodate this request.',
  },
  cancelled: {
    label: 'Cancelled',
    textClass: 'text-[#6B5362]',
    subtleBg: 'bg-[#F5EEF2]',
    description: 'Booking was cancelled.',
  },
};

export function getUpcomingDates(daysCount = 14): Array<{
  iso: string;
  dayShort: string;
  dayNum: string;
  monthShort: string;
}> {
  const result = [];
  const base = new Date();
  for (let i = 0; i < daysCount; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    result.push({
      iso: `${yyyy}-${mm}-${dd}`,
      dayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
    });
  }
  return result;
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 640,
  quality = 0.76,
  maxLength = 175000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        if (typeof reader.result === 'string' && reader.result.length <= maxLength) {
          resolve(reader.result);
        } else {
          reject(new Error('Unsupported image format. Please choose a JPEG, PNG, or WebP photo.'));
        }
      };
      img.onload = () => {
        const longestSide = Math.max(img.width, img.height, 1);
        let targetScale = Math.min(1, maxWidth / longestSide);
        let bestDataUrl = '';

        for (let pass = 0; pass < 4; pass++) {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(64, Math.round(img.width * targetScale));
          canvas.height = Math.max(64, Math.round(img.height * targetScale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            if (typeof reader.result === 'string' && reader.result.length <= maxLength) {
              resolve(reader.result);
              return;
            }
            reject(new Error('Image processing unavailable in this browser'));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const qualities = [quality, 0.62, 0.5, 0.38, 0.3];
          for (const q of qualities) {
            bestDataUrl = canvas.toDataURL('image/jpeg', q);
            if (bestDataUrl.length <= maxLength) {
              resolve(bestDataUrl);
              return;
            }
          }
          targetScale *= 0.72;
        }

        if (bestDataUrl.length <= maxLength) {
          resolve(bestDataUrl);
        } else {
          reject(new Error('Image is too large even after compression. Please pick a smaller photo.'));
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function downloadCsv(filename: string, rows: Array<Record<string, string | number>>): void {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = String(row[h] ?? '');
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
