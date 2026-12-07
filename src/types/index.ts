export type UserRole = 'client' | 'provider' | 'admin';

export type BookingStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type VerificationStatus = 'verified' | 'pending' | 'unverified' | 'rejected';

export type AccountStatus = 'active' | 'suspended';

export type ClientRoute =
  | 'home'
  | 'explore'
  | 'provider-detail'
  | 'bookings'
  | 'messages'
  | 'notifications'
  | 'profile';

export type ProviderRoute =
  | 'dashboard'
  | 'requests'
  | 'bookings'
  | 'earnings'
  | 'profile'
  | 'messages'
  | 'notifications';

export type AdminRoute =
  | 'overview'
  | 'providers'
  | 'users'
  | 'bookings'
  | 'reports';

export type AuthScreen =
  | 'welcome'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'role-setup';

export interface ProviderPhoto {
  id: string;
  url: string;
  caption: string;
  isPrimary: boolean;
  isPrivate?: boolean;
}

export interface ProviderService {
  id: string;
  title: string;
  category: string;
  description: string;
  hourlyRate: number;
  minHours: number;
}

export interface ProviderReview {
  id: string;
  clientId: string;
  clientName: string;
  rating: number;
  date: string;
  comment: string;
  serviceTitle: string;
  verifiedBooking: boolean;
}

export interface AvailabilityDay {
  day: string; // 'Mon', 'Tue', etc.
  enabled: boolean;
  slots: string[]; // e.g. ['12:00', '15:00', '18:00', '20:00']
}

export interface ProviderProfile {
  id: string;
  displayName: string;
  age: number;
  email: string;
  headline: string;
  shortBio: string;
  fullBio: string;
  neighborhood: string;
  city: string;
  distanceMiles: number;
  approxCoords: { x: number; y: number }; // percentage coordinates on Miami stylized map (0-100)
  latLng: { lat: number; lng: number };
  startingPrice: number;
  rating: number;
  reviewCount: number;
  profileViews: number;
  isOnline: boolean;
  availabilityLabel: string;
  isFeatured: boolean;
  isDiscreetPortfolio?: boolean;
  verificationStatus: VerificationStatus;
  accountStatus: AccountStatus;
  joinedDate: string;
  responseTime: string;
  languages: string[];
  serviceAreas: string[];
  durations: number[]; // hours: [2, 3, 4, 6, 8]
  boundaries: string[];
  categories: string[];
  photos: ProviderPhoto[];
  services: ProviderService[];
  availability: AvailabilityDay[];
  reviews: ProviderReview[];
  cancellationPolicy: string;
}

export interface PaymentMethod {
  id: string;
  brand: 'Visa' | 'Mastercard' | 'Amex';
  last4: string;
  expiry: string;
  holderName: string;
  isDefault: boolean;
}

export interface ClientProfile {
  id: string;
  displayName: string;
  email: string;
  phone: string;
  ageConfirmed: boolean;
  avatarUrl?: string;
  initials: string;
  neighborhood: string;
  city: string;
  bio: string;
  memberSince: string;
  isVerified: boolean;
  accountStatus: AccountStatus;
  savedProviderIds: string[];
  recentlyViewedIds: string[];
  blockedIds: string[];
  paymentMethods: PaymentMethod[];
  privacy: {
    discreetBillingDescriptor: boolean;
    hideLastSeen: boolean;
    requireMutualLocationConsent: boolean;
    allowProfilePreviewToProviders: boolean;
  };
  security: {
    twoFactorEnabled: boolean;
    loginAlerts: boolean;
    autoLockMinutes: number;
  };
  trustedContact: {
    name: string;
    phone: string;
  };
}

export interface Booking {
  id: string;
  referenceCode: string;
  clientId: string;
  clientName: string;
  clientInitials: string;
  clientAvatar?: string;
  providerId: string;
  providerName: string;
  providerPhoto?: string;
  providerNeighborhood: string;
  serviceId: string;
  serviceTitle: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. '19:30'
  durationHours: number;
  hourlyRate: number;
  subtotal: number;
  platformFee: number;
  totalAmount: number;
  providerPayout: number;
  meetingArrangement: 'Public Venue' | 'Fine Dining' | 'Private Event / Gala' | 'Hotel Lounge' | 'Yacht / Excursion';
  venueNotes: string;
  clientNotes: string;
  status: BookingStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: 'client' | 'provider' | 'admin';
  locationSharing: {
    clientConsent: boolean;
    providerConsent: boolean;
    lastUpdated?: string;
  };
  reviewSubmitted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: 'client' | 'provider' | 'system';
  text: string;
  timestamp: string;
  read: boolean;
  bookingRef?: string;
}

export interface Conversation {
  id: string;
  clientId: string;
  clientName: string;
  clientInitials: string;
  providerId: string;
  providerName: string;
  providerPhoto?: string;
  providerNeighborhood: string;
  lastMessageText: string;
  lastMessageAt: string;
  unreadByClient: number;
  unreadByProvider: number;
  isBlocked?: boolean;
  blockedBy?: 'client' | 'provider';
}

export type NotificationType =
  | 'booking_request'
  | 'booking_accepted'
  | 'booking_rejected'
  | 'booking_confirmed'
  | 'booking_cancelled'
  | 'booking_completed'
  | 'booking_reminder'
  | 'message'
  | 'payment'
  | 'verification';

export interface AppNotification {
  id: string;
  recipientRole: 'client' | 'provider';
  recipientId: string;
  type: NotificationType;
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  relatedBookingId?: string;
  relatedConversationId?: string;
}

export interface Transaction {
  id: string;
  bookingId: string;
  referenceCode: string;
  providerId: string;
  clientName: string;
  serviceTitle: string;
  date: string;
  grossAmount: number;
  platformFee: number;
  netPayout: number;
  status: 'completed' | 'pending' | 'refunded';
  isSimulated: true;
}

export interface SafetyReport {
  id: string;
  reporterRole: 'client' | 'provider';
  reporterName: string;
  targetType: 'provider' | 'client' | 'booking' | 'message';
  targetId: string;
  targetName: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolutionNote?: string;
  createdAt: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

export interface PersistedState {
  version: number;
  isAuthenticated: boolean;
  activeRole: UserRole;
  activeClientId: string;
  activeProviderId: string;
  selectedLocation: string;
  clients: ClientProfile[];
  providers: ProviderProfile[];
  bookings: Booking[];
  conversations: Conversation[];
  messages: Message[];
  notifications: AppNotification[];
  transactions: Transaction[];
  reports: SafetyReport[];
}
