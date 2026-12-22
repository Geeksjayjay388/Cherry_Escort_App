import { createContext } from 'react';
import {
  AccountStatus,
  AdminAccount,
  AdminAuditLog,
  AdminRoute,
  AppNotification,
  AvailabilityDay,
  Booking,
  BookingStatus,
  ClientProfile,
  ClientRoute,
  Conversation,
  CurrencyCode,
  EscrowPaymentMethod,
  Message,
  PaymentRequest,
  ProviderPhoto,
  ProviderProfile,
  ProviderReview,
  ProviderRoute,
  ProviderService,
  SafetyReport,
  SwipeRecord,
  SuspensionAppeal,
  SuspensionAppealStatus,
  ToastItem,
  UserRole,
  VerificationStatus,
  PaymentTransaction,
  PaymentDispute,
  ProviderPayoutAccount,
} from '../types';
import type { ProfileCompletionSection } from '../utils/format';

export interface CherryAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface CreateBookingInput {
  providerId: string;
  serviceId: string;
  date: string;
  time: string;
  durationHours: number;
  meetingArrangement: Booking['meetingArrangement'];
  venueNotes: string;
  clientNotes: string;
}

export interface ReportTarget {
  targetType: SafetyReport['targetType'];
  targetId: string;
  targetName: string;
}

export interface CherryContextValue {
  // Auth & Lifecycle
  authReady: boolean;
  firebaseUser: CherryAuthUser | null;
  needsOnboarding: boolean;
  isSystemAdmin: boolean;
  activeRole: UserRole;
  userAccount: ClientProfile | null;
  activeProvider: ProviderProfile | null;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  toggleCurrency: () => void;
  // Data collections
  providers: ProviderProfile[];
  providersLoaded: boolean;
  allUsers: ClientProfile[];
  bookings: Booking[];
  bookingsLoaded: boolean;
  conversations: Conversation[];
  conversationsLoaded: boolean;
  activeMessages: Message[];
  paymentRequests: PaymentRequest[];
  paymentTransactions: PaymentTransaction[];
  paymentDisputes: PaymentDispute[];
  payoutAccount: ProviderPayoutAccount | null;
  notifications: AppNotification[];
  swipes: SwipeRecord[];
  reports: SafetyReport[];
  adminAuditLogs: AdminAuditLog[];
  suspensionAppeals: SuspensionAppeal[];
  providerReviews: ProviderReview[];
  mySubmittedReviews: Record<string, number>;
  refreshAllFeeds: () => Promise<void>;
  // Location & Nearby
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;
  userCoords: { lat: number; lng: number } | null;
  locationLabel: string;
  requestUserLocation: () => void;
  getProviderDistanceKm: (p: ProviderProfile) => number;
  // Navigation & UI state
  clientRoute: ClientRoute;
  providerRoute: ProviderRoute;
  adminRoute: AdminRoute;
  selectedProviderId: string | null;
  activeConversationId: string | null;
  mobileChatOpen: boolean;
  exploreSearchQuery: string;
  exploreCategoryFilter: string;
  bookingModalProviderId: string | null;
  reportTarget: ReportTarget | null;
  emergencyModalOpen: boolean;
  liveNotificationBanner: AppNotification | null;
  dismissLiveNotificationBanner: () => void;
  pendingCallAccept: { conversationId: string; callId: string } | null;
  setPendingCallAccept: (pending: { conversationId: string; callId: string } | null) => void;
  toasts: ToastItem[];
  // Unread counters
  unreadClientMessages: number;
  unreadProviderMessages: number;
  unreadClientNotifications: number;
  unreadProviderNotifications: number;
  pendingProviderRequestsCount: number;
  pendingAdminVerificationsCount: number;
  openAdminReportsCount: number;
  // Actions
  navigateClient: (
    route: ClientRoute,
    options?: { providerId?: string; search?: string; category?: string; conversationId?: string }
  ) => void;
  navigateProvider: (route: ProviderRoute, options?: { conversationId?: string }) => void;
  navigateAdmin: (route: AdminRoute) => void;
  openConversation: (conversationId: string) => void;
  closeMobileChat: () => void;
  goBack: (fallbackClientRoute?: ClientRoute) => void;
  setExploreSearchQuery: (q: string) => void;
  setExploreCategoryFilter: (cat: string) => void;
  setActiveConversationId: (id: string | null) => void;
  openBookingModal: (providerId: string) => void;
  closeBookingModal: (skipHistoryBack?: boolean) => void;
  openReportModal: (target: ReportTarget) => void;
  closeReportModal: () => void;
  setEmergencyModalOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Sign-Out Confirmation & Section Navigation
  signOutConfirmOpen: boolean;
  requestSignOut: () => void;
  cancelSignOut: () => void;
  confirmSignOut: () => Promise<void>;
  providerEditorFocusSection: ProfileCompletionSection | null;
  setProviderEditorFocusSection: (section: ProfileCompletionSection | null) => void;
  navigateProviderProfileSection: (section: ProfileCompletionSection) => void;
  activateCompanionProfile: () => Promise<void>;
  // Auth actions
  signInWithGoogle: () => Promise<void>;
  completeOnboarding: (payload: {
    role: 'client' | 'provider';
    displayName: string;
    neighborhood: string;
    age: number;
    bio?: string;
    phone?: string;
  }) => Promise<void>;
  setAdminMode: (enabled: boolean) => void;
  logout: () => Promise<void>;
  // Client actions
  toggleSaveProvider: (providerId: string) => Promise<void>;
  viewProviderProfile: (providerId: string) => void;
  recordSwipe: (providerId: string, direction: 'left' | 'right') => Promise<void>;
  updateClientProfile: (patch: Partial<ClientProfile>) => Promise<void>;
  submitBookingRequest: (input: CreateBookingInput) => Promise<Booking | null>;
  cancelBooking: (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => Promise<void>;
  toggleLocationConsent: (bookingId: string, party: 'client' | 'provider') => Promise<void>;
  submitReview: (bookingId: string, rating: number, comment: string) => Promise<void>;
  submitPaymentRequestReview: (paymentRequestId: string, rating: number, comment: string) => Promise<boolean>;
  // Provider actions
  toggleProviderOnline: () => Promise<void>;
  updateProviderProfile: (patch: Partial<ProviderProfile>) => Promise<void>;
  addProviderPhoto: (photo: Omit<ProviderPhoto, 'id'>) => Promise<void>;
  removeProviderPhoto: (photoId: string) => Promise<void>;
  setPrimaryProviderPhoto: (photoId: string) => Promise<void>;
  upsertProviderService: (service: Omit<ProviderService, 'id'> & { id?: string }) => Promise<void>;
  removeProviderService: (serviceId: string) => Promise<void>;
  updateProviderAvailability: (availability: AvailabilityDay[]) => Promise<void>;
  acceptBookingRequest: (bookingId: string) => Promise<void>;
  rejectBookingRequest: (bookingId: string, reason?: string) => Promise<void>;
  updateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => Promise<void>;
  // Messaging & Chat Escrow Payments
  startOrOpenConversation: (providerId: string, initialPrompt?: string) => Promise<string | null>;
  sendMessage: (conversationId: string, text: string) => Promise<void>;
  sendChatMedia: (
    conversationId: string,
    file: File,
    mediaType: 'image' | 'video_note'
  ) => Promise<void>;
  requestChatPayment: (input: {
    conversationId: string;
    amountKes: number;
    description: string;
    bookingId?: string;
  }) => Promise<PaymentRequest | null>;
  payEscrowPaymentRequest: (
    paymentRequestId: string,
    paymentMethod: EscrowPaymentMethod
  ) => Promise<void>;
  declinePaymentRequest: (paymentRequestId: string) => Promise<void>;
  releaseEscrowPayment: (paymentRequestId: string) => Promise<boolean>;
  payEscrowPaymentRequestWithStk: (paymentRequestId: string, phoneNumber: string) => Promise<{ success: boolean; transactionId: string; message: string; pending?: boolean }>;
  payBookingWithStk: (bookingId: string, phoneNumber: string) => Promise<{ success: boolean; transactionId: string; message: string; pending?: boolean }>;
  verifyMpesaStkTransaction: (transactionId: string) => Promise<{ success: boolean; completed: boolean; status: 'pending' | 'completed' | 'failed' | 'cancelled'; message: string }>;
  requestProviderPayoutWithMpesa: (amountKes: number, phoneNumber: string) => Promise<{ success: boolean; message: string }>;
  saveProviderPayoutAccount: (mpesaPhone: string, accountName: string) => Promise<void>;
  submitPaymentDispute: (input: { bookingId?: string; paymentRequestId?: string; reason: string; details: string }) => Promise<void>;
  resolvePaymentDisputeByAdmin: (disputeId: string, action: 'refund' | 'release' | 'dismiss', adminNotes?: string) => Promise<void>;
  markConversationRead: (conversationId: string) => Promise<void>;
  clearConversation: (conversationId: string) => Promise<{ ok: boolean; error?: string }>;
  deleteConversation: (conversationId: string) => Promise<{ ok: boolean; error?: string }>;
  toggleBlockConversation: (conversationId: string) => Promise<void>;
  unblockAccount: (targetId: string) => Promise<void>;
  // Notifications
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  // Safety & Admin
  submitSafetyReport: (input: {
    targetType: SafetyReport['targetType'];
    targetId: string;
    targetName: string;
    reason: string;
    details: string;
  }) => Promise<{ ok: boolean; error?: string; duplicate?: boolean }>;
  adminSetProviderVerification: (providerId: string, status: VerificationStatus) => Promise<void>;
  adminToggleProviderFeatured: (providerId: string) => Promise<void>;
  adminSetAccountStatus: (type: 'client' | 'provider', id: string, status: AccountStatus) => Promise<void>;
  adminListAccounts: () => Promise<AdminAccount[]>;
  adminAddUserAsAdmin: (email: string) => Promise<boolean>;
  adminUpdateReport: (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => Promise<void>;
  adminDeleteReport: (reportId: string) => Promise<void>;
  submitSuspensionAppeal: (
    message: string,
    contactInfo?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  adminUpdateSuspensionAppeal: (
    appealId: string,
    status: SuspensionAppealStatus,
    adminResponse: string
  ) => Promise<void>;
}

export const CherryContext = createContext<CherryContextValue | null>(null);
