export const NAIROBI_NEIGHBORHOODS = [
  'All Nairobi',
  'Westlands',
  'Kilimani',
  'Riverside',
  'Lavington',
  'Kileleshwa',
  'Karen',
  'Gigiri',
  'Upper Hill',
  'Nairobi CBD',
] as const;

export const KENYA_CITIES = [
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Eldoret',
  'Nyeri',
  'Meru',
  'Nanyuki',
  'Machakos',
  'Thika',
  'Naivasha',
  'Kakamega',
  'Kisii',
  'Malindi',
  'Kitale',
  'Garissa',
  'Lodwar',
  'Embu',
  'Voi',
  'Narok',
  'Diani',
] as const;

export const KENYA_LOCATIONS = [
  ...NAIROBI_NEIGHBORHOODS.filter((location) => location !== 'All Nairobi'),
  ...KENYA_CITIES,
] as const;

export function getKenyaCityLabel(location: string): string {
  return NAIROBI_NEIGHBORHOODS.some((neighborhood) => neighborhood === location)
    ? 'Nairobi, Kenya'
    : `${location}, Kenya`;
}

export const NAIROBI_CENTER = { lat: -1.2921, lng: 36.8219 };

export const NAIROBI_HUB_COORDS: Record<string, { lat: number; lng: number }> = {
  'All Kenya': { lat: 0.0236, lng: 37.9062 },
  'All Nairobi': { lat: -1.2864, lng: 36.8172 },
  Westlands: { lat: -1.2673, lng: 36.8111 },
  Kilimani: { lat: -1.2914, lng: 36.7875 },
  Riverside: { lat: -1.2709, lng: 36.7983 },
  Lavington: { lat: -1.2797, lng: 36.7712 },
  Kileleshwa: { lat: -1.2792, lng: 36.7824 },
  Karen: { lat: -1.3189, lng: 36.7069 },
  Gigiri: { lat: -1.2336, lng: 36.8091 },
  'Upper Hill': { lat: -1.2981, lng: 36.8169 },
  'Nairobi CBD': { lat: -1.2864, lng: 36.8172 },
  Mombasa: { lat: -4.0435, lng: 39.6682 },
  Kisumu: { lat: -0.0917, lng: 34.768 },
  Nakuru: { lat: -0.3031, lng: 36.08 },
  Eldoret: { lat: 0.5143, lng: 35.2698 },
  Nyeri: { lat: -0.4197, lng: 36.9553 },
  Meru: { lat: 0.0463, lng: 37.6559 },
  Nanyuki: { lat: 0.0167, lng: 37.0722 },
  Machakos: { lat: -1.5177, lng: 37.2634 },
  Thika: { lat: -1.0333, lng: 37.0693 },
  Naivasha: { lat: -0.7172, lng: 36.431 },
  Kakamega: { lat: 0.2827, lng: 34.7519 },
  Kisii: { lat: -0.6817, lng: 34.7667 },
  Malindi: { lat: -3.2192, lng: 40.1169 },
  Kitale: { lat: 1.0157, lng: 35.0062 },
  Garissa: { lat: -0.4532, lng: 39.6461 },
  Lodwar: { lat: 3.1191, lng: 35.5964 },
  Embu: { lat: -0.5399, lng: 37.4574 },
  Voi: { lat: -3.3961, lng: 38.5561 },
  Narok: { lat: -1.0783, lng: 35.8601 },
  Diani: { lat: -4.2796, lng: 39.5942 },
};

export const SERVICE_CATEGORIES = [
  'Fine Dining',
  'Galas & Events',
  'Art & Culture',
  'Safari & Sunset',
  'Shopping & Styling',
  'Corporate Plus-One',
  'Travel Companion',
] as const;

export const MEETING_ARRANGEMENTS = [
  'Fine Dining',
  'Public Venue',
  'Private Event / Gala',
  'Hotel Lounge',
  'Safari / Excursion',
] as const;

export const REPORT_REASONS = [
  'Inappropriate behavior or boundary violation',
  'Misleading profile photos or identity',
  'Solicitation or unlawful request',
  'Off-platform payment scam attempt',
  'Harassment or safety concern',
] as const;
