import { AvailabilityDay, BookingStatus, CurrencyCode, ProviderPayoutAccount, ProviderProfile } from '../types';

export const KES_PER_USD = 129;
export const MAX_PROVIDER_PHOTOS = 5;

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

export function getPrimaryPhoto(provider?: ProviderProfile | null): string | undefined {
  if (!provider || !Array.isArray(provider.photos)) return undefined;
  const primary = provider.photos.find((p) => p?.isPrimary && Boolean(p?.url));
  return primary?.url ?? provider.photos[0]?.url;
}

export type ProfileCompletionSection = 'photos' | 'details' | 'boundaries' | 'schedule' | 'payout';

export interface ProfileCompletionCheck {
  id: string;
  label: string;
  description: string;
  done: boolean;
  section: ProfileCompletionSection;
}

export interface ProfileCompletionResult {
  percent: number;
  isComplete: boolean;
  completedCount: number;
  totalCount: number;
  missing: string[];
  missingChecks: ProfileCompletionCheck[];
  checks: ProfileCompletionCheck[];
  firstIncompleteSection: ProfileCompletionSection;
}

export const WEEKDAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function createDefaultWeeklyAvailability(): AvailabilityDay[] {
  return WEEKDAY_ORDER.map((day) => ({
    day,
    enabled: false,
    slots: ['18:00', '20:00'],
  }));
}

export function normalizeWeeklyAvailability(availability?: AvailabilityDay[]): AvailabilityDay[] {
  const existing = Array.isArray(availability) ? availability : [];
  const byDay = new Map(existing.map((entry) => [entry.day, entry]));
  return WEEKDAY_ORDER.map((day) => {
    const match = byDay.get(day);
    if (!match) {
      return { day, enabled: false, slots: ['18:00', '20:00'] };
    }
    return {
      day,
      enabled: Boolean(match.enabled),
      slots: Array.isArray(match.slots) && match.slots.length > 0 ? match.slots : ['18:00', '20:00'],
    };
  });
}

export function calculateProfileCompletion(
  provider?: ProviderProfile | null,
  options?: { payoutAccount?: ProviderPayoutAccount | null; includePayoutCheck?: boolean }
): ProfileCompletionResult {
  const includePayoutCheck = options?.includePayoutCheck !== false;
  if (!provider) {
    return {
      percent: 0,
      isComplete: false,
      completedCount: 0,
      totalCount: includePayoutCheck ? 9 : 8,
      missing: [],
      missingChecks: [],
      checks: [],
      firstIncompleteSection: 'photos',
    };
  }
  const payoutDigits = (options?.payoutAccount?.mpesaPhone ?? '').replace(/\D/g, '');
  const photos = Array.isArray(provider.photos) ? provider.photos : [];
  const serviceAreas = Array.isArray(provider.serviceAreas) ? provider.serviceAreas : [];
  const languages = Array.isArray(provider.languages) ? provider.languages : [];
  const boundaries = Array.isArray(provider.boundaries) ? provider.boundaries : [];
  const availability = Array.isArray(provider.availability) ? provider.availability : [];

  const validPhotos = photos.filter((photo) => Boolean(photo?.url?.trim()));
  const hasPrimaryPhoto = photos.some((photo) => photo?.isPrimary && Boolean(photo?.url?.trim()));
  const hasGalleryPhotos = validPhotos.length >= 2;
  const hasBasics =
    (provider.displayName ?? '').trim().length >= 2 &&
    Number(provider.age || 0) >= 18 &&
    Boolean((provider.neighborhood ?? '').trim()) &&
    serviceAreas.some((area) => Boolean(area?.trim()));
  const hasBio = Boolean((provider.shortBio ?? '').trim());
  const hasRate = Number.isFinite(provider.startingPriceKes) && provider.startingPriceKes > 0;
  const hasLanguages = languages.some((lang) => Boolean(lang?.trim()));
  const hasBoundaries = boundaries.some((boundary) => Boolean(boundary?.trim()));
  const hasAvailability = availability.some(
    (day) => day?.enabled && Array.isArray(day.slots) && day.slots.length > 0
  );

  const checks: ProfileCompletionCheck[] = [
    {
      id: 'primary_photo',
      label: 'Primary profile picture',
      description: 'Set a clear cover photo for your card',
      done: hasPrimaryPhoto,
      section: 'photos',
    },
    {
      id: 'gallery_photos',
      label: 'At least 2 gallery photos',
      description: 'Upload 2 or more tasteful photos',
      done: hasGalleryPhotos,
      section: 'photos',
    },
    {
      id: 'basics',
      label: 'Name, age (18+) & location',
      description: 'Display name, primary area & service areas',
      done: hasBasics,
      section: 'details',
    },
    {
      id: 'bio',
      label: 'Profile bio',
      description: 'Add a short introduction for clients',
      done: hasBio,
      section: 'details',
    },
    {
      id: 'rate',
      label: 'Starting hourly rate (KES)',
      description: 'Set your hourly companionship rate',
      done: hasRate,
      section: 'details',
    },
    {
      id: 'languages',
      label: 'Spoken languages',
      description: 'Add at least 1 language you speak',
      done: hasLanguages,
      section: 'details',
    },
    {
      id: 'boundaries',
      label: 'Service boundaries',
      description: 'Specify at least 1 boundary for bookings',
      done: hasBoundaries,
      section: 'boundaries',
    },
    {
      id: 'availability',
      label: 'Weekly availability hours',
      description: 'Enable at least 1 day with booking slots',
      done: hasAvailability,
      section: 'schedule',
    },
  ];

  if (includePayoutCheck) {
    checks.push({
      id: 'payout',
      label: 'M-Pesa payout number',
      description: 'Save a valid M-Pesa number for escrow payouts',
      done: payoutDigits.length >= 9,
      section: 'payout',
    });
  }

  const completedCount = checks.filter((c) => c.done).length;
  const totalCount = checks.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const missingChecks = checks.filter((c) => !c.done);

  return {
    percent,
    isComplete: completedCount === totalCount,
    completedCount,
    totalCount,
    missing: missingChecks.map((c) => c.label),
    missingChecks,
    checks,
    firstIncompleteSection: missingChecks[0]?.section ?? 'photos',
  };
}

export function isProviderPubliclyVisible(provider: ProviderProfile): boolean {
  if (provider.accountStatus !== 'active') return false;
  if (
    provider.availabilityLabel === 'Inactive · Complete profile' ||
    provider.availabilityLabel === 'Account suspended'
  ) {
    return false;
  }
  return calculateProfileCompletion(provider, { includePayoutCheck: false }).isComplete;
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
  const result: any[] = [];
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
