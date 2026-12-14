import { BookingStatus, CurrencyCode, ProviderProfile } from '../types';

export const KES_PER_USD = 129;
export const MAX_PROVIDER_PHOTOS = 5;

export function formatCurrency(kesAmount: number, currency: CurrencyCode = 'KES'): string {
  const safeAmount = Number.isFinite(kesAmount) ? kesAmount : 0;
  if (currency === 'USD') {
    const usd = Math.round(safeAmount / KES_PER_USD);
    return `$${usd.toLocaleString('en-US')}`;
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

export function formatLastSeenStatus(isoString?: string | null): { isOnline: boolean; label: string } {
  if (!isoString) return { isOnline: false, label: 'Private chat · Active' };
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) return { isOnline: false, label: 'Private chat' };
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 120) return { isOnline: true, label: 'Active now' };
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return { isOnline: false, label: `Last seen ${mins}m ago` };
  const hours = Math.floor(mins / 60);
  if (hours < 24) return { isOnline: false, label: `Last seen ${hours}h ago` };
  const days = Math.floor(hours / 24);
  if (days === 1) return { isOnline: false, label: 'Last seen yesterday' };
  return { isOnline: false, label: `Last seen ${days}d ago` };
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
    {
      ok: provider.photos.some((photo) => photo.isPrimary && Boolean(photo.url.trim())),
      label: 'Profile picture',
    },
    {
      ok: provider.photos.length >= MAX_PROVIDER_PHOTOS,
      label: `${MAX_PROVIDER_PHOTOS} profile photos`,
    },
    { ok: Boolean(provider.shortBio.trim()), label: 'Profile bio' },
    { ok: provider.boundaries.some((boundary) => Boolean(boundary.trim())), label: 'Service boundaries' },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; color: string; bg: string; description: string }
> = {
  pending: {
    label: 'Pending review',
    color: '#B45309',
    bg: '#FFFBEB',
    description: 'Awaiting companion confirmation.',
  },
  accepted: {
    label: 'Accepted',
    color: '#D91F55',
    bg: '#FCE7EF',
    description: 'Companion accepted your request.',
  },
  confirmed: {
    label: 'Confirmed',
    color: '#047857',
    bg: '#ECFDF5',
    description: 'Scheduled and confirmed by both parties.',
  },
  in_progress: {
    label: 'In progress',
    color: '#C13F69',
    bg: '#FCE7EF',
    description: 'Active engagement currently underway.',
  },
  completed: {
    label: 'Completed',
    color: '#351923',
    bg: '#F6EEF2',
    description: 'Engagement concluded successfully.',
  },
  rejected: {
    label: 'Declined',
    color: '#BE123C',
    bg: '#FFF1F2',
    description: 'Companion was unable to accommodate this request.',
  },
  cancelled: {
    label: 'Cancelled',
    color: '#6B5362',
    bg: '#F5EEF2',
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
