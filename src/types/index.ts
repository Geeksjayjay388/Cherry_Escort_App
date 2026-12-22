export type UserRole = 'client' | 'provider' | 'admin';

export type CurrencyCode = 'KES' | 'USD';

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
  | 'revenue'
  | 'reports'
  | 'appeals'
  | 'admins';

export type SuspensionAppealStatus = 'submitted' | 'reviewing' | 'resolved' | 'dismissed';

export interface SuspensionAppeal {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  contactInfo: string;
  role: 'client' | 'provider';
  message: string;
  status: SuspensionAppealStatus;
  adminResponse: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccount {
  userId: string;
  email: string;
  role: string;
}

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
  hourlyRateKes: number;
  minHours: number;
}

export interface ProviderReview {
  id: string;
  clientId: string;
  providerId: string;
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
  slots: string[];
}

export interface ProviderProfile {
  id: string;
  ownerUid: string;
  displayName: string;
  age: number;
  headline: string;
  shortBio: string;
  fullBio: string;
  neighborhood: string;
  city: string;
  lat: number;
  lng: number;
  startingPriceKes: number;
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
  durations: number[];
  boundaries: string[];
  categories: string[];
  photos: ProviderPhoto[];
  services: ProviderService[];
  availability: AvailabilityDay[];
  cancellationPolicy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientProfile {
  uid: string;
  id: string;
  role: 'client' | 'provider';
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
  preferredCurrency: CurrencyCode;
  savedProviderIds: string[];
  recentlyViewedIds: string[];
  blockedIds: string[];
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
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  providerPhoto?: string;
  providerNeighborhood: string;
  serviceId: string;
  serviceTitle: string;
  date: string;
  time: string;
  durationHours: number;
  hourlyRateKes: number;
  subtotalKes: number;
  platformFeeKes: number;
  totalAmountKes: number;
  providerPayoutKes: number;
  meetingArrangement:
    | 'Fine Dining'
    | 'Public Venue'
    | 'Private Event / Gala'
    | 'Hotel Lounge'
    | 'Safari / Excursion';
  venueNotes: string;
  clientNotes: string;
  status: BookingStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: 'client' | 'provider' | 'admin';
  locationSharing: {
    clientConsent: boolean;
    providerConsent: boolean;
    forcedOnBooking?: boolean;
    clientLat?: number;
    clientLng?: number;
    lastUpdated?: string;
  };
  escrowStatus?: 'unpaid' | 'held_in_escrow' | 'released' | 'refunded';
  reviewSubmitted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PaymentRequestStatus =
  | 'requested'
  | 'held_in_escrow'
  | 'released'
  | 'declined'
  | 'refunded';

export type EscrowPaymentMethod = 'mpesa';

export interface PaymentRequest {
  id: string;
  conversationId: string;
  bookingId?: string;
  clientId: string;
  clientName: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  amountKes: number;
  platformFeeKes: number;
  providerPayoutKes: number;
  description: string;
  status: PaymentRequestStatus;
  paymentMethod?: EscrowPaymentMethod;
  paidAt?: string;
  releasedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: 'client' | 'provider' | 'system';
  messageType?: 'text' | 'payment_request' | 'system' | 'image' | 'video_note';
  paymentRequestId?: string;
  attachmentPath?: string;
  attachmentContentType?: string;
  text: string;
  timestamp: string;
  read: boolean;
  isPending?: boolean;
  bookingRef?: string;
}

export interface Conversation {
  id: string;
  clientId: string;
  clientName: string;
  clientInitials: string;
  providerId: string;
  providerOwnerUid: string;
  providerName: string;
  providerPhoto?: string;
  clientPhoto?: string;
  providerNeighborhood: string;
  lastMessageText: string;
  lastMessageSenderId?: string;
  lastMessageAt: string;
  unreadByClient: number;
  unreadByProvider: number;
  clientTyping?: boolean;
  providerTyping?: boolean;
  isBlocked: boolean;
  blockedBy?: 'client' | 'provider' | null;
  clearedByClientAt?: string | null;
  clearedByProviderAt?: string | null;
  hiddenByClientAt?: string | null;
  hiddenByProviderAt?: string | null;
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
  senderId: string;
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

export interface SwipeRecord {
  id: string;
  clientId: string;
  providerId: string;
  direction: 'left' | 'right';
  createdAt: string;
}

export interface SafetyReport {
  id: string;
  reporterId: string;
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
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  entityType: 'report' | 'provider' | 'user' | 'booking' | 'appeal' | 'admin';
  entityId: string;
  details: string;
  createdAt: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}

export interface PaymentTransaction {
  id: string;
  paymentRequestId?: string;
  bookingId?: string;
  userId: string;
  transactionType: 'stk_push' | 'payout' | 'refund';
  phoneNumber: string;
  amountKes: number;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  externalReference?: string;
  giftedTransactionId?: string;
  mpesaReceiptNumber?: string;
  errorMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDispute {
  id: string;
  bookingId?: string;
  paymentRequestId?: string;
  openedById: string;
  openedByRole: 'client' | 'provider';
  reason: string;
  details: string;
  status: 'open' | 'under_review' | 'refunded_to_client' | 'released_to_provider' | 'dismissed';
  adminNotes?: string;
  resolutionActorId?: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderPayoutAccount {
  id: string;
  providerId: string;
  userId: string;
  mpesaPhone: string;
  accountName: string;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
}
