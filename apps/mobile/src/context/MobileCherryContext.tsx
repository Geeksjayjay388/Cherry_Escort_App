import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import type { RealtimeChannel, User as SupabaseUser } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import type {
  MediaStream as NativeMediaStream,
  MediaStreamTrack as NativeMediaStreamTrack,
  RTCPeerConnection as NativeRTCPeerConnection,
  RTCIceCandidate as NativeRTCIceCandidate,
} from 'react-native-webrtc';
import {
  AccountStatus,
  AdminAccount,
  AdminRoute,
  AppNotification,
  AvailabilityDay,
  Booking,
  BookingStatus,
  CallInvite,
  ClientProfile,
  ClientRoute,
  Conversation,
  CurrencyCode,
  EscrowPaymentMethod,
  Message,
  PaymentRequest,
  ProviderPayoutAccount,
  ProviderPhoto,
  ProviderProfile,
  ProviderReview,
  ProviderRoute,
  ProviderService,
  SafetyReport,
  SuspensionAppeal,
  SuspensionAppealStatus,
  SwipeRecord,
  ToastItem,
  UserRole,
  VerificationStatus,
} from '../types';
import {
  clearCorruptSupabaseSession,
  isInvalidRefreshTokenError,
  isSupabaseConfigured,
  supabase,
} from '../lib/supabase';
import { getNativeWebRTC } from '../lib/nativeWebRTC';
import { requestCallMediaPermissions, requestCameraPermission } from '../lib/nativePermissions';
import { uploadChatMediaAttachment, type MobileMediaAsset } from '../lib/chatMedia';
import { requestMobileMpesaStkPush, verifyMobileMpesaPayment } from '../services/paymentService';
import {
  getKenyaCityLabel,
  NAIROBI_CENTER,
  NAIROBI_HUB_COORDS,
} from '../services/marketplaceData';
import {
  calculateDistanceKm,
  calculateProfileCompletion,
  createDefaultWeeklyAvailability,
  generateId,
  generateRefCode,
  getPrimaryPhoto,
  isProviderPubliclyVisible,
  MAX_PROVIDER_PHOTOS,
  type ProfileCompletionSection,
} from '../utils/format';
import { recordMissedCallInChat } from '../utils/missedCallLog';

try {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const foregroundCall =
        AppState.currentState === 'active' &&
        ['call', 'call_status'].includes(String(notification.request.content.data?.type || ''));
      return {
        shouldShowBanner: !foregroundCall,
        shouldShowList: !foregroundCall,
        shouldPlaySound: !foregroundCall,
        shouldSetBadge: true,
      };
    },
  });
} catch (err) {
  console.warn('Could not register notification handler.', err);
}

// Android 8+ notification channels are immutable once created, so define every
// channel once with its final importance, sound, vibration, and lockscreen settings.
async function ensureAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync('messages_v2', {
      name: 'Messages',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 220, 120, 220],
      enableVibrate: true,
      lightColor: '#C13F69',
      showBadge: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }),
    Notifications.setNotificationChannelAsync('calls_v5', {
      name: 'Incoming Calls',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 350, 200, 350],
      enableVibrate: true,
      sound: 'cherry_ringtone.wav',
      lightColor: '#F42E85',
      showBadge: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }),
    Notifications.setNotificationChannelAsync('bookings_v2', {
      name: 'Bookings & Updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 200, 100, 200],
      enableVibrate: true,
      lightColor: '#C13F69',
      showBadge: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }),
  ]).catch((err) => {
    console.warn('Could not configure Android notification channels.', err);
  });
}

if (Platform.OS === 'android') {
  void ensureAndroidNotificationChannels();
}

type NativeGoogleSignin = typeof import('@react-native-google-signin/google-signin').GoogleSignin;
let googleSignin: NativeGoogleSignin | null = null;
try {
  // Expo Go has no Google native module; keep that from preventing app startup.
  googleSignin = require('@react-native-google-signin/google-signin').GoogleSignin as NativeGoogleSignin;
} catch {
  googleSignin = null;
}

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
  authReady: boolean;
  supabaseConfigured: boolean;
  firebaseUser: CherryAuthUser | null;
  needsOnboarding: boolean;
  onboardingSaving: boolean;
  isSystemAdmin: boolean;
  activeRole: UserRole;
  userAccount: ClientProfile | null;
  activeProvider: ProviderProfile | null;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  toggleCurrency: () => void;
  providers: ProviderProfile[];
  providersLoaded: boolean;
  allUsers: ClientProfile[];
  bookings: Booking[];
  bookingsLoaded: boolean;
  conversations: Conversation[];
  conversationsLoaded: boolean;
  activeMessages: Message[];
  activeMessagesLoaded: boolean;
  chatLastSeenMap: Record<string, string | null>;
  paymentRequests: PaymentRequest[];
  payoutAccount: ProviderPayoutAccount | null;
  notifications: AppNotification[];
  swipes: SwipeRecord[];
  reports: SafetyReport[];
  suspensionAppeals: SuspensionAppeal[];
  providerReviews: ProviderReview[];
  mySubmittedReviews: Record<string, number>;
  refreshAllFeeds: () => Promise<void>;
  saveProviderPayoutAccount: (mpesaPhone: string, accountName: string) => Promise<void>;
  incomingCall: CallInvite | null;
  activeCall: CallInvite | null;
  localCallStream: NativeMediaStream | null;
  remoteCallStream: NativeMediaStream | null;
  toggleCallMute: () => void;
  toggleCallCamera: () => void;
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;
  userCoords: { lat: number; lng: number } | null;
  locationLabel: string;
  requestUserLocation: () => Promise<void>;
  getProviderDistanceKm: (p: ProviderProfile) => number;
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
  legalModalTab: 'terms' | 'guidelines' | null;
  googleOAuthSheetUrl: string | null;
  googleOAuthRedirectUri: string;
  googleOAuthInitializing: boolean;
  liveNotificationBanner: AppNotification | null;
  dismissLiveNotificationBanner: () => void;
  toasts: ToastItem[];
  unreadClientMessages: number;
  unreadProviderMessages: number;
  unreadClientNotifications: number;
  unreadProviderNotifications: number;
  pendingProviderRequestsCount: number;
  pendingAdminVerificationsCount: number;
  openAdminReportsCount: number;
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
  closeBookingModal: () => void;
  openReportModal: (target: ReportTarget) => void;
  closeReportModal: () => void;
  setEmergencyModalOpen: (open: boolean) => void;
  openLegalModal: (tab: 'terms' | 'guidelines') => void;
  closeLegalModal: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  // Sign-Out Confirmation & Section Navigation
  signOutConfirmOpen: boolean;
  requestSignOut: () => void;
  cancelSignOut: () => void;
  confirmSignOut: () => Promise<void>;
  providerEditorFocusSection: ProfileCompletionSection | null;
  setProviderEditorFocusSection: (section: ProfileCompletionSection | null) => void;
  navigateProviderProfileSection: (section: ProfileCompletionSection) => void;
  activateCompanionProfile: () => Promise<void>;
  openGoogleOAuthSheet: () => Promise<void>;
  closeGoogleOAuthSheet: () => void;
  completeOAuthCallbackUrl: (url: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; cancelled?: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string; needsConfirmation?: boolean }>;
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
  toggleSaveProvider: (providerId: string) => Promise<void>;
  viewProviderProfile: (providerId: string) => void;
  recordSwipe: (providerId: string, direction: 'left' | 'right') => Promise<void>;
  updateClientProfile: (patch: Partial<ClientProfile>) => Promise<void>;
  submitBookingRequest: (input: CreateBookingInput) => Promise<Booking | null>;
  cancelBooking: (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => Promise<void>;
  toggleLocationConsent: (bookingId: string, party: 'client' | 'provider') => Promise<void>;
  submitReview: (bookingId: string, rating: number, comment: string) => Promise<void>;
  submitPaymentRequestReview: (paymentRequestId: string, rating: number, comment: string) => Promise<boolean>;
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
  startOrOpenConversation: (providerId: string, initialPrompt?: string) => Promise<string | null>;
  sendMessage: (conversationId: string, text: string) => Promise<void>;
  sendChatMedia: (
    conversationId: string,
    asset: MobileMediaAsset,
    mediaType: 'image' | 'video_note',
    caption?: string
  ) => Promise<void>;
  setTypingStatus: (conversationId: string, isTyping: boolean) => Promise<void>;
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
  payEscrowPaymentRequestWithStk: (
    paymentRequestId: string,
    phoneNumber: string
  ) => Promise<{ success: boolean; transactionId: string; message: string; pending?: boolean }>;
  verifyMpesaStkTransaction: (
    transactionId: string
  ) => Promise<{ success: boolean; completed: boolean; status: 'pending' | 'completed' | 'failed' | 'cancelled'; message: string }>;
  declinePaymentRequest: (paymentRequestId: string) => Promise<void>;
  releaseEscrowPayment: (paymentRequestId: string) => Promise<boolean>;
  markConversationRead: (conversationId: string) => Promise<void>;
  clearConversation: (conversationId: string) => Promise<{ ok: boolean; error?: string }>;
  deleteConversation: (conversationId: string) => Promise<{ ok: boolean; error?: string }>;
  toggleBlockConversation: (conversationId: string) => Promise<void>;
  unblockAccount: (targetId: string) => Promise<void>;
  startCallInvite: (conversationId: string, mode: 'audio' | 'video') => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  declineIncomingCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  upgradeActiveCallToVideo: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  submitSafetyReport: (input: {
    targetType: SafetyReport['targetType'];
    targetId: string;
    targetName: string;
    reason: string;
    details?: string;
  }) => Promise<{ ok: boolean; error?: string; duplicate?: boolean }>;
  adminSetProviderVerification: (providerId: string, status: VerificationStatus) => Promise<void>;
  adminToggleProviderFeatured: (providerId: string) => Promise<void>;
  adminSetAccountStatus: (type: 'client' | 'provider', id: string, status: AccountStatus) => Promise<void>;
  adminListAccounts: () => Promise<AdminAccount[]>;
  adminAddUserAsAdmin: (email: string) => Promise<boolean>;
  adminUpdateReport: (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => Promise<void>;
  adminDeleteReport: (reportId: string) => Promise<void>;
  inspectConversationMessages: (
    conversationId: string
  ) => Promise<{
    participants: string;
    messages: Array<{ id: string; senderLabel: string; senderRole: string; text: string; timestamp: string }>;
  }>;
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

export function useCherry(): CherryContextValue {
  const ctx = useContext(CherryContext);
  if (!ctx) {
    throw new Error('useCherry must be used inside MobileCherryProvider');
  }
  return ctx;
}

function extractAuthParamsFromUrl(url: string): Record<string, string> {
  const result: Record<string, string> = {};
  const parts = url.split(/[?#]/).slice(1);
  for (const part of parts) {
    for (const pair of part.split('&')) {
      const idx = pair.indexOf('=');
      if (idx > 0) {
        const key = decodeURIComponent(pair.slice(0, idx));
        const val = decodeURIComponent(pair.slice(idx + 1).replace(/\+/g, ' '));
        result[key] = val;
      }
    }
  }
  return result;
}

function mapSupabaseAuthUser(user: SupabaseUser | null): CherryAuthUser | null {
  if (!user) return null;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const displayName =
    typeof meta.full_name === 'string'
      ? meta.full_name
      : typeof meta.name === 'string'
      ? meta.name
      : null;
  const photoURL =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
      ? meta.picture
      : null;
  return {
    uid: user.id,
    email: user.email ?? null,
    displayName,
    photoURL,
  };
}

function mapUserRow(row: Record<string, any>): ClientProfile {
  return {
    uid: String(row.id || ''),
    id: String(row.id || ''),
    role: row.role === 'provider' ? 'provider' : 'client',
    displayName: String(row.display_name || 'Cherry Member'),
    email: String(row.email || ''),
    phone: String(row.phone || ''),
    ageConfirmed: Boolean(row.age_confirmed),
    avatarUrl: typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : undefined,
    initials: String(row.initials || 'CH'),
    neighborhood: String(row.neighborhood || 'Westlands'),
    city: String(row.city || 'Nairobi, Kenya'),
    bio: String(row.bio || ''),
    memberSince: String(row.created_at || new Date().toISOString()).slice(0, 7),
    isVerified: Boolean(row.is_verified),
    accountStatus: row.account_status === 'suspended' ? 'suspended' : 'active',
    preferredCurrency: row.preferred_currency === 'USD' ? 'USD' : 'KES',
    savedProviderIds: Array.isArray(row.saved_provider_ids) ? row.saved_provider_ids : [],
    recentlyViewedIds: Array.isArray(row.recently_viewed_ids) ? row.recently_viewed_ids : [],
    blockedIds: Array.isArray(row.blocked_ids) ? row.blocked_ids : [],
    privacy: row.privacy ?? {
      discreetBillingDescriptor: true,
      hideLastSeen: false,
      requireMutualLocationConsent: true,
      allowProfilePreviewToProviders: true,
    },
    security: row.security ?? {
      twoFactorEnabled: false,
      loginAlerts: true,
      autoLockMinutes: 30,
    },
    trustedContact: row.trusted_contact ?? { name: '', phone: '' },
  };
}

function mapProviderRow(row: Record<string, any>): ProviderProfile {
  const rowPhotos: ProviderPhoto[] = Array.isArray(row.photos) ? row.photos : [];
  const primaryPhoto = rowPhotos.find((photo) => photo.isPrimary);
  const photos = (
    primaryPhoto
      ? [primaryPhoto, ...rowPhotos.filter((photo) => photo.id !== primaryPhoto.id)]
      : rowPhotos
  ).slice(0, MAX_PROVIDER_PHOTOS);

  return {
    id: String(row.id || ''),
    ownerUid: String(row.owner_uid || ''),
    displayName: String(row.display_name || 'Companion'),
    age: Number(row.age || 0),
    headline: String(row.headline || ''),
    shortBio: String(row.short_bio || ''),
    fullBio: String(row.full_bio || ''),
    neighborhood: String(row.neighborhood || ''),
    city: String(row.city || ''),
    lat: Number(row.lat ?? NAIROBI_CENTER.lat),
    lng: Number(row.lng ?? NAIROBI_CENTER.lng),
    startingPriceKes: Number(row.starting_price_kes ?? 0),
    rating: Number(row.rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    profileViews: Number(row.profile_views ?? 0),
    isOnline: Boolean(row.is_online),
    availabilityLabel: String(row.availability_label || 'Not available'),
    isFeatured: Boolean(row.is_featured),
    isDiscreetPortfolio: Boolean(row.is_discreet_portfolio),
    verificationStatus: row.verification_status || 'pending',
    accountStatus: row.account_status === 'suspended' ? 'suspended' : 'active',
    joinedDate: String(row.joined_date || ''),
    responseTime: String(row.response_time || 'New listing'),
    languages: Array.isArray(row.languages) ? row.languages : [],
    serviceAreas: Array.isArray(row.service_areas) ? row.service_areas : [],
    durations: Array.isArray(row.durations) ? row.durations : [],
    boundaries: Array.isArray(row.boundaries) ? row.boundaries : [],
    categories: Array.isArray(row.categories) ? row.categories : [],
    photos,
    services: Array.isArray(row.services) ? row.services : [],
    availability: Array.isArray(row.availability) ? row.availability : [],
    cancellationPolicy: String(row.cancellation_policy || ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function mapBookingRow(row: Record<string, any>): Booking {
  return {
    id: String(row.id || ''),
    referenceCode: String(row.reference_code || ''),
    clientId: String(row.client_id || ''),
    clientName: String(row.client_name || ''),
    clientInitials: String(row.client_initials || 'CH'),
    providerId: String(row.provider_id || ''),
    providerOwnerUid: String(row.provider_owner_uid || ''),
    providerName: String(row.provider_name || ''),
    providerPhoto: typeof row.provider_photo === 'string' && row.provider_photo ? row.provider_photo : undefined,
    providerNeighborhood: String(row.provider_neighborhood || 'Nairobi'),
    serviceId: String(row.service_id || ''),
    serviceTitle: String(row.service_title || ''),
    date: String(row.date || ''),
    time: String(row.time || ''),
    durationHours: Number(row.duration_hours || 2),
    hourlyRateKes: Number(row.hourly_rate_kes || 0),
    subtotalKes: Number(row.subtotal_kes || 0),
    platformFeeKes: Number(row.platform_fee_kes || 0),
    totalAmountKes: Number(row.total_amount_kes || 0),
    providerPayoutKes: Number(row.provider_payout_kes || 0),
    meetingArrangement: row.meeting_arrangement || 'Fine Dining',
    venueNotes: String(row.venue_notes || ''),
    clientNotes: String(row.client_notes || ''),
    status: row.status || 'pending',
    rejectionReason: row.rejection_reason ?? undefined,
    cancellationReason: row.cancellation_reason ?? undefined,
    cancelledBy: row.cancelled_by ?? undefined,
    locationSharing: row.location_sharing ?? { clientConsent: false, providerConsent: false },
    escrowStatus: row.escrow_status ?? 'unpaid',
    reviewSubmitted: Boolean(row.review_submitted),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapConversationRow(row: Record<string, any>): Conversation {
  return {
    id: String(row.id || ''),
    clientId: String(row.client_id || ''),
    clientName: String(row.client_name || ''),
    clientInitials: String(row.client_initials || 'CH'),
    providerId: String(row.provider_id || ''),
    providerOwnerUid: String(row.provider_owner_uid || ''),
    providerName: String(row.provider_name || ''),
    providerPhoto: typeof row.provider_photo === 'string' && row.provider_photo ? row.provider_photo : undefined,
    clientPhoto: typeof row.client_photo === 'string' && row.client_photo ? row.client_photo : undefined,
    providerNeighborhood: String(row.provider_neighborhood || 'Nairobi'),
    lastMessageText: String(row.last_message_text || ''),
    lastMessageSenderId: row.last_message_sender_id ?? undefined,
    lastMessageAt: String(row.updated_at || row.created_at || new Date().toISOString()),
    unreadByClient: Number(row.unread_by_client || 0),
    unreadByProvider: Number(row.unread_by_provider || 0),
    clientTyping: Boolean(row.client_typing),
    providerTyping: Boolean(row.provider_typing),
    isBlocked: Boolean(row.is_blocked),
    blockedBy: row.blocked_by ?? null,
    clearedByClientAt: row.cleared_by_client_at ? String(row.cleared_by_client_at) : null,
    clearedByProviderAt: row.cleared_by_provider_at ? String(row.cleared_by_provider_at) : null,
    hiddenByClientAt: row.hidden_by_client_at ? String(row.hidden_by_client_at) : null,
    hiddenByProviderAt: row.hidden_by_provider_at ? String(row.hidden_by_provider_at) : null,
  };
}

function mapMessageRow(row: Record<string, any>): Message {
  return {
    id: String(row.id || ''),
    conversationId: String(row.conversation_id || ''),
    senderId: String(row.sender_id || ''),
    senderRole: row.sender_role || 'client',
    messageType: row.message_type || 'text',
    paymentRequestId: typeof row.payment_request_id === 'string' ? row.payment_request_id : undefined,
    attachmentPath: typeof row.attachment_path === 'string' ? row.attachment_path : undefined,
    attachmentContentType:
      typeof row.attachment_content_type === 'string' ? row.attachment_content_type : undefined,
    text: String(row.text || ''),
    timestamp: String(row.created_at || new Date().toISOString()),
    read: Boolean(row.read),
    bookingRef: row.booking_ref ?? undefined,
  };
}

function mapPaymentRequestRow(row: Record<string, any>): PaymentRequest {
  return {
    id: String(row.id || ''),
    conversationId: String(row.conversation_id || ''),
    bookingId: typeof row.booking_id === 'string' ? row.booking_id : undefined,
    clientId: String(row.client_id || ''),
    clientName: String(row.client_name || ''),
    providerId: String(row.provider_id || ''),
    providerOwnerUid: String(row.provider_owner_uid || ''),
    providerName: String(row.provider_name || ''),
    amountKes: Number(row.amount_kes || 0),
    platformFeeKes: Number(row.platform_fee_kes || 0),
    providerPayoutKes: Number(row.provider_payout_kes || 0),
    description: String(row.description || ''),
    status: row.status || 'requested',
    paymentMethod: row.payment_method === 'gifted' ? 'mpesa' : row.payment_method ?? undefined,
    paidAt: row.paid_at ? String(row.paid_at) : undefined,
    releasedAt: row.released_at ? String(row.released_at) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapNotificationRow(row: Record<string, any>): AppNotification {
  return {
    id: String(row.id || ''),
    senderId: String(row.sender_id || ''),
    recipientRole: (row.recipient_role === 'provider' ? 'provider' : 'client') as 'client' | 'provider',
    recipientId: String(row.recipient_id || ''),
    type: row.type || 'message',
    title: String(row.title || ''),
    body: String(row.body || ''),
    timestamp: String(row.created_at || new Date().toISOString()),
    read: Boolean(row.read),
    relatedBookingId: row.related_booking_id ?? undefined,
    relatedConversationId: row.related_conversation_id ?? undefined,
  };
}

function mapReportRow(row: Record<string, any>): SafetyReport {
  return {
    id: String(row.id || ''),
    reporterId: String(row.reporter_id || ''),
    reporterRole: (row.reporter_role === 'provider' ? 'provider' : 'client') as 'client' | 'provider',
    reporterName: String(row.reporter_name || ''),
    targetType: row.target_type || 'provider',
    targetId: String(row.target_id || ''),
    targetName: String(row.target_name || ''),
    reason: String(row.reason || ''),
    details: String(row.details || ''),
    status: row.status || 'open',
    resolutionNote: row.resolution_note ?? undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapSuspensionAppealRow(row: Record<string, any>): SuspensionAppeal {
  return {
    id: String(row.id || ''),
    userId: String(row.user_id || ''),
    displayName: String(row.display_name || 'Cherry member'),
    email: String(row.email || ''),
    contactInfo: String(row.contact_info || ''),
    role: row.role === 'provider' ? 'provider' : 'client',
    message: String(row.message || ''),
    status: (row.status || 'submitted') as SuspensionAppealStatus,
    adminResponse: String(row.admin_response || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapCallInviteRow(row: Record<string, any>): CallInvite {
  return {
    id: String(row.id || ''),
    conversationId: String(row.conversation_id || ''),
    callerId: String(row.caller_id || ''),
    callerName: String(row.caller_name || 'Cherry member'),
    calleeId: String(row.callee_id || ''),
    calleeName: String(row.callee_name || 'Cherry member'),
    mode: row.mode === 'video' ? 'video' : 'audio',
    status: row.status || 'ringing',
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export function MobileCherryProvider({ children }: { children: React.ReactNode }) {
  const sb = supabase;
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<CherryAuthUser | null>(null);
  const [userAccount, setUserAccount] = useState<ClientProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  const [adminViewActive, setAdminViewActive] = useState(false);

  const [currency, setCurrencyState] = useState<CurrencyCode>('KES');
  const [selectedLocation, setSelectedLocationState] = useState<string>(() => {
    try {
      return globalThis.localStorage?.getItem('cherry_mobile_location_v1') || 'All Kenya';
    } catch {
      return 'All Kenya';
    }
  });
  const setSelectedLocation = useCallback((loc: string) => {
    setSelectedLocationState(loc);
    try {
      globalThis.localStorage?.setItem('cherry_mobile_location_v1', loc);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('Nairobi');

  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [allUsers, setAllUsers] = useState<ClientProfile[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationsLoaded, setConversationsLoaded] = useState(false);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [activeMessagesLoaded, setActiveMessagesLoaded] = useState(false);
  const activeMessageCacheRef = useRef<Record<string, Message[]>>({});
  const [chatLastSeenMap, setChatLastSeenMap] = useState<Record<string, string | null>>({});
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [payoutAccount, setPayoutAccount] = useState<ProviderPayoutAccount | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [swipes, setSwipes] = useState<SwipeRecord[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [suspensionAppeals, setSuspensionAppeals] = useState<SuspensionAppeal[]>([]);
  const [providerReviews, setProviderReviews] = useState<ProviderReview[]>([]);
  const [mySubmittedReviews, setMySubmittedReviews] = useState<Record<string, number>>({});
  const [incomingCall, setIncomingCall] = useState<CallInvite | null>(null);
  const [activeCall, setActiveCall] = useState<CallInvite | null>(null);
  const [localCallStream, setLocalCallStream] = useState<NativeMediaStream | null>(null);
  const [remoteCallStream, setRemoteCallStream] = useState<NativeMediaStream | null>(null);
  const nativePeerRef = useRef<NativeRTCPeerConnection | null>(null);
  const nativeLocalStreamRef = useRef<NativeMediaStream | null>(null);
  const nativeCallChannelRef = useRef<RealtimeChannel | null>(null);
  const nativeCandidateChannelRef = useRef<RealtimeChannel | null>(null);
  const nativePendingIceRef = useRef<Array<Record<string, unknown>>>([]);
  const nativePendingRemoteIceRef = useRef<
    Array<{ candidate: string; sdpMid: string | null; sdpMLineIndex: number | null }>
  >([]);
  const nativeCallReadyRef = useRef(false);
  const nativeCallIdRef = useRef<string | null>(null);
  const callAcceptLockRef = useRef(false);

  const [clientRoute, setClientRoute] = useState<ClientRoute>('home');
  const [providerRoute, setProviderRoute] = useState<ProviderRoute>('dashboard');
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('overview');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreCategoryFilter, setExploreCategoryFilter] = useState('All');
  const [bookingModalProviderId, setBookingModalProviderId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [emergencyModalOpen, setEmergencyModalOpenState] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<'terms' | 'guidelines' | null>(null);

  const [googleOAuthSheetUrl, setGoogleOAuthSheetUrl] = useState<string | null>(null);
  const [googleOAuthInitializing, setGoogleOAuthInitializing] = useState(false);
  const googleOAuthRedirectUri = useMemo(
    () =>
      Platform.OS === 'web'
        ? typeof window !== 'undefined'
          ? window.location.origin
          : 'cherry://auth/callback'
        : 'cherry://auth/callback',
    []
  );

  const [liveNotificationBanner, setLiveNotificationBanner] = useState<AppNotification | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [providerEditorFocusSection, setProviderEditorFocusSection] = useState<ProfileCompletionSection | null>(null);

  const appStateRef = useRef<string>(AppState.currentState ?? 'active');
  const initialNotifBootedRef = useRef(false);
  const seenNotifIdsRef = useRef<Record<string, boolean>>({});
  const scheduledLocalNotifIdsRef = useRef<Record<string, boolean>>({});
  const scheduledCallNotifRef = useRef<Record<string, boolean>>({});
  const activeCallNotifIdRef = useRef<string | null>(null);
  const expoPushTokenRef = useRef<string | null>(null);
  const markingReadRef = useRef<Record<string, boolean>>({});
  const markingReadCooldownRef = useRef<Record<string, number>>({});
  const outgoingCallTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const oauthCallbackTasksRef = useRef(new Map<string, Promise<{ ok: boolean; error?: string }>>());
  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const disposeNativeCall = useCallback(() => {
    if (nativeCallChannelRef.current) void sb?.removeChannel(nativeCallChannelRef.current);
    if (nativeCandidateChannelRef.current) void sb?.removeChannel(nativeCandidateChannelRef.current);
    nativeCallChannelRef.current = null;
    nativeCandidateChannelRef.current = null;
    nativePeerRef.current?.close();
    nativePeerRef.current = null;
    nativeLocalStreamRef.current?.getTracks().forEach((track) => track.stop());
    nativeLocalStreamRef.current = null;
    nativePendingIceRef.current = [];
    nativePendingRemoteIceRef.current = [];
    nativeCallReadyRef.current = false;
    nativeCallIdRef.current = null;
    callAcceptLockRef.current = false;
    setLocalCallStream(null);
    setRemoteCallStream(null);
  }, [sb]);

  const flushPendingRemoteIce = useCallback(async (peer: NativeRTCPeerConnection) => {
    if (!peer.remoteDescription || !nativePendingRemoteIceRef.current.length) return;
    const rtc = getNativeWebRTC();
    const queued = nativePendingRemoteIceRef.current.splice(0);
    for (const item of queued) {
      try {
        await peer.addIceCandidate(
          new rtc.RTCIceCandidate({
            candidate: item.candidate,
            sdpMid: item.sdpMid,
            sdpMLineIndex: item.sdpMLineIndex,
          })
        );
      } catch (error) {
        console.warn('Could not apply buffered remote call candidate.', error);
      }
    }
  }, []);

  const createNativePeer = useCallback(
    (callId: string, conversationId: string, side: 'caller' | 'callee') => {
      if (!sb) throw new Error('Calling is unavailable until Cherry connects to Supabase.');
      disposeNativeCall();
      const rtc = getNativeWebRTC();
      const iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }> = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },
      ];
      const turnUrl = process.env.EXPO_PUBLIC_TURN_URL?.trim();
      if (turnUrl) {
        iceServers.push({
          urls: turnUrl,
          username: process.env.EXPO_PUBLIC_TURN_USERNAME?.trim() || undefined,
          credential: process.env.EXPO_PUBLIC_TURN_CREDENTIAL?.trim() || undefined,
        });
      }
      const peer = new rtc.RTCPeerConnection({
        iceServers,
        iceCandidatePoolSize: 6,
      });
      nativePeerRef.current = peer;
      nativeCallIdRef.current = callId;
      peer.onicecandidate = (rawEvent) => {
        const event = rawEvent as unknown as { candidate: NativeRTCIceCandidate | null };
        const rawCand = event.candidate;
        if (!rawCand) return;
        const candJson =
          typeof rawCand.toJSON === 'function'
            ? rawCand.toJSON()
            : {
                candidate: rawCand.candidate,
                sdpMid: rawCand.sdpMid ?? null,
                sdpMLineIndex: rawCand.sdpMLineIndex ?? null,
              };
        if (!candJson?.candidate) return;
        const row = {
          id: generateId('cand'),
          call_id: callId,
          conversation_id: conversationId,
          sender_id: firebaseUser?.uid,
          side,
          candidate: candJson.candidate,
          sdp_mid: candJson.sdpMid ?? null,
          sdp_m_line_index: candJson.sdpMLineIndex ?? null,
        };
        if (!nativeCallReadyRef.current) {
          nativePendingIceRef.current.push(row);
          return;
        }
        void sb.from('call_candidates').insert(row).then(({ error }) => {
          if (error) console.warn('Could not send a call network candidate.', error.message);
        });
      };
      peer.ontrack = (rawEvent) => {
        const event = rawEvent as unknown as { streams: NativeMediaStream[]; track: NativeMediaStreamTrack };
        const [stream] = event.streams ?? [];
        const syncRemoteStream = () => {
          setRemoteCallStream((previous) => {
            const seenTracks = new Map<string, NativeMediaStreamTrack>();
            for (const existingTrack of previous?.getTracks() ?? []) {
              if (existingTrack.readyState !== 'ended') {
                seenTracks.set(existingTrack.id, existingTrack);
              }
            }
            const incomingTracks = stream ? stream.getTracks() : event.track ? [event.track] : [];
            for (const track of incomingTracks) {
              if (track && track.readyState !== 'ended') {
                seenTracks.set(track.id, track);
              }
            }
            if (event.track && event.track.readyState !== 'ended') {
              seenTracks.set(event.track.id, event.track);
            }
            // Always create a fresh MediaStream wrapper so React & RTCView update immediately when video arrives after audio
            return new rtc.MediaStream(Array.from(seenTracks.values()));
          });
        };
        syncRemoteStream();
        if (event.track) {
          event.track.onunmute = () => syncRemoteStream();
          event.track.onended = () => syncRemoteStream();
        }
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'connected') {
          setActiveCall((prev) => (prev && prev.status !== 'connected' ? { ...prev, status: 'connected' } : prev));
        }
        if (peer.connectionState === 'failed') {
          pushToast({
            title: 'Call could not connect',
            description: 'Check network connection or switch between Wi-Fi and mobile data.',
            variant: 'warning',
          });
        }
      };
      return peer;
    },
    [sb, firebaseUser?.uid, disposeNativeCall, pushToast]
  );

  const flushNativeIce = useCallback(async () => {
    if (!sb) return;
    // ICE gathering is asynchronous. Mark signaling ready even if the first
    // candidate has not arrived yet, or later candidates will stay queued
    // forever and neither peer can establish the call.
    nativeCallReadyRef.current = true;
    if (!nativePendingIceRef.current.length) return;
    const pending = nativePendingIceRef.current.splice(0);
    const { error } = await sb.from('call_candidates').insert(pending);
    if (error) console.warn('Could not send queued call network candidates.', error.message);
  }, [sb]);

  const listenNativeCandidates = useCallback(
    (callId: string, remoteSide: 'caller' | 'callee', peer: NativeRTCPeerConnection) => {
      if (!sb) return;
      if (nativeCandidateChannelRef.current) void sb.removeChannel(nativeCandidateChannelRef.current);
      const seen = new Set<string>();
      const addCandidate = (row: Record<string, any>) => {
        if (row.side !== remoteSide || !row.candidate || seen.has(String(row.id))) return;
        seen.add(String(row.id));
        const candPayload = {
          candidate: String(row.candidate),
          sdpMid: typeof row.sdp_mid === 'string' ? row.sdp_mid : null,
          sdpMLineIndex: typeof row.sdp_m_line_index === 'number' ? row.sdp_m_line_index : null,
        };
        if (!peer.remoteDescription) {
          nativePendingRemoteIceRef.current.push(candPayload);
          return;
        }
        void peer
          .addIceCandidate(new (getNativeWebRTC().RTCIceCandidate)(candPayload))
          .catch((error: unknown) => console.warn('Could not apply a call network candidate.', error));
      };
      const channel = sb
        .channel(`mobile-call-candidates-${callId}-${remoteSide}-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'call_candidates', filter: `call_id=eq.${callId}` },
          (payload) => addCandidate(payload.new as Record<string, any>)
        )
        .subscribe();
      nativeCandidateChannelRef.current = channel;
      void sb
        .from('call_candidates')
        .select('id, side, candidate, sdp_mid, sdp_m_line_index')
        .eq('call_id', callId)
        .eq('side', remoteSide)
        .order('created_at', { ascending: true })
        .then(({ data, error }) => {
          if (error) console.warn('Could not load call network candidates.', error.message);
          (data ?? []).forEach((row) => addCandidate(row as Record<string, any>));
        });
    },
    [sb]
  );

  const watchNativeCall = useCallback(
    (call: CallInvite, role: 'caller' | 'callee', peer: NativeRTCPeerConnection) => {
      if (!sb) return;
      if (nativeCallChannelRef.current) void sb.removeChannel(nativeCallChannelRef.current);
      let handledOffer = '';
      let handledAnswer = '';
      let signalingUpdates = Promise.resolve();
      const applySignalRow = async (row: Record<string, any>) => {
        if (row.status === 'ended' || row.status === 'rejected') {
          disposeNativeCall();
          setActiveCall(null);
          return;
        }
        if (row.mode === 'video') {
          setActiveCall((prev) => (prev && prev.mode !== 'video' ? { ...prev, mode: 'video' } : prev));
        }
        if (row.status === 'connected') {
          setActiveCall((prev) => (prev && prev.status !== 'connected' ? { ...prev, status: 'connected' } : prev));
        }
        if (role === 'caller' && row.answer?.sdp && !peer.remoteDescription) {
          await peer.setRemoteDescription(
            new (getNativeWebRTC().RTCSessionDescription)({
              type: 'answer',
              sdp: String(row.answer.sdp),
            })
          );
          await flushPendingRemoteIce(peer);
          listenNativeCandidates(call.id, 'callee', peer);
        }
        const reOffer = row.re_offer as { sdp?: string; by?: string } | null;
        if (reOffer?.sdp && reOffer.by !== firebaseUser?.uid && handledOffer !== reOffer.sdp) {
          handledOffer = reOffer.sdp;
          await peer.setRemoteDescription(
            new (getNativeWebRTC().RTCSessionDescription)({ type: 'offer', sdp: String(reOffer.sdp) })
          );
          await flushPendingRemoteIce(peer);
          const answer = await peer.createAnswer();
          await peer.setLocalDescription(answer);
          const { error } = await sb
            .from('calls')
            .update({
              re_answer: { type: 'answer', sdp: peer.localDescription?.sdp || answer.sdp || '', by: firebaseUser?.uid },
              updated_at: new Date().toISOString(),
            })
            .eq('id', call.id);
          if (error) throw error;
        }
        const reAnswer = row.re_answer as { sdp?: string; by?: string } | null;
        if (reAnswer?.sdp && reAnswer.by !== firebaseUser?.uid && handledAnswer !== reAnswer.sdp) {
          handledAnswer = reAnswer.sdp;
          await peer.setRemoteDescription(
            new (getNativeWebRTC().RTCSessionDescription)({ type: 'answer', sdp: String(reAnswer.sdp) })
          );
          await flushPendingRemoteIce(peer);
        }
      };

      const channel = sb
        .channel(`mobile-call-${call.id}-${role}-${Date.now()}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${call.id}` },
          (payload) => {
            signalingUpdates = signalingUpdates
              .then(() => applySignalRow(payload.new as Record<string, any>))
              .catch((error: unknown) => {
                pushToast({
                  title: 'Call connection failed',
                  description: error instanceof Error ? error.message : String(error),
                  variant: 'error',
                });
              });
          }
        )
        .subscribe();
      nativeCallChannelRef.current = channel;
      void sb
        .from('calls')
        .select('answer, status, mode, re_offer, re_answer')
        .eq('id', call.id)
        .maybeSingle()
        .then(({ data, error }) => {
          if (error || !data) return;
          signalingUpdates = signalingUpdates
            .then(() => applySignalRow(data as Record<string, any>))
            .catch((answerError: unknown) => {
              pushToast({
                title: 'Call connection failed',
                description: answerError instanceof Error ? answerError.message : String(answerError),
                variant: 'error',
              });
            });
        });
    },
    [sb, firebaseUser?.uid, disposeNativeCall, flushPendingRemoteIce, listenNativeCandidates, pushToast]
  );

  const toggleCallMute = useCallback(() => {
    const tracks = nativeLocalStreamRef.current?.getAudioTracks() ?? [];
    const nextEnabled = tracks.some((track) => !track.enabled);
    tracks.forEach((track) => {
      track.enabled = nextEnabled;
    });
  }, []);

  const toggleCallCamera = useCallback(() => {
    const tracks = nativeLocalStreamRef.current?.getVideoTracks() ?? [];
    const nextEnabled = tracks.some((track) => !track.enabled);
    tracks.forEach((track) => {
      track.enabled = nextEnabled;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const dismissLiveNotificationBanner = useCallback(() => {
    setLiveNotificationBanner(null);
  }, []);

  const activeRole: UserRole = useMemo(() => {
    if (isSystemAdmin && adminViewActive) return 'admin';
    return userAccount?.role ?? 'client';
  }, [isSystemAdmin, adminViewActive, userAccount?.role]);

  const hydrateUserSession = useCallback(
    async (authUser: SupabaseUser | null) => {
      const mappedAuth = mapSupabaseAuthUser(authUser);
      setFirebaseUser(mappedAuth);

      if (!authUser || !mappedAuth || !sb) {
        setUserAccount(null);
        setNeedsOnboarding(false);
        setIsSystemAdmin(false);
        setAdminViewActive(false);
        setProviders([]);
        setProvidersLoaded(false);
        setAllUsers([]);
        setBookings([]);
        setBookingsLoaded(false);
        setConversations([]);
        setConversationsLoaded(false);
        setActiveMessages([]);
        setActiveMessagesLoaded(false);
        activeMessageCacheRef.current = {};
        setChatLastSeenMap({});
        setPaymentRequests([]);
        setPayoutAccount(null);
        setNotifications([]);
        setSwipes([]);
        setReports([]);
        setSuspensionAppeals([]);
        setProviderReviews([]);
        setMySubmittedReviews({});
        setIncomingCall(null);
        setActiveCall(null);
        initialNotifBootedRef.current = false;
        seenNotifIdsRef.current = {};
        setAuthReady(true);
        return;
      }

      try {
        // Admin access is granted strictly by an existing row in public.admins.
        // No account can ever self-promote or auto-elevate by email on sign-in.
        let adminExists = false;
        try {
          const { data: adminRow, error: adminErr } = await sb
            .from('admins')
            .select('user_id')
            .eq('user_id', authUser.id)
            .maybeSingle();
          if (!adminErr && adminRow?.user_id === authUser.id) adminExists = true;
        } catch {
          // Ignore admin lookup warning
        }

        setIsSystemAdmin(adminExists);
        if (!adminExists) {
          setAdminViewActive(false);
        }

        const { data: userRow, error: userErr } = await sb
          .from('users')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (userErr) {
          console.warn('Supabase users query warning:', userErr.message);
        }

        if (userRow) {
          const profile = mapUserRow(userRow);
          setUserAccount(profile);
          setCurrencyState(profile.preferredCurrency);
          setNeedsOnboarding(false);
        } else {
          setUserAccount(null);
          setNeedsOnboarding(true);
        }
      } catch (err) {
        console.error('Error during session hydration:', err);
        setNeedsOnboarding(true);
      } finally {
        setAuthReady(true);
      }
    },
    [sb]
  );

  const completeOAuthCallbackUrl = useCallback(
    async (url: string): Promise<{ ok: boolean; error?: string }> => {
      if (!sb || !url) return { ok: false };
      const params = extractAuthParamsFromUrl(url);
      if (params.error || params.error_description) {
        const msg = params.error_description || params.error || 'Authentication was cancelled.';
        setGoogleOAuthSheetUrl(null);
        pushToast({ title: 'Sign-in interrupted', description: msg, variant: 'warning' });
        return { ok: false, error: msg };
      }

      if (!params.code && !params.access_token) {
        return { ok: false };
      }

      // Android delivers the same deep link both to Expo Linking and to
      // openAuthSessionAsync. Share one exchange promise so PKCE codes are
      // never consumed twice (the second exchange reports a verifier mismatch).
      const callbackKey = params.code || `${params.access_token}:${params.refresh_token || ''}`;
      const existingTask = oauthCallbackTasksRef.current.get(callbackKey);
      if (existingTask) return existingTask;

      const task = (async (): Promise<{ ok: boolean; error?: string }> => {
        try {
          if (params.access_token && params.refresh_token) {
            const { error } = await sb.auth.setSession({
              access_token: params.access_token,
              refresh_token: params.refresh_token,
            });
            if (error) throw error;
          } else if (params.code) {
            const { error } = await sb.auth.exchangeCodeForSession(params.code);
            if (error) throw error;
          } else {
            throw new Error('Google sign-in callback did not include a valid session token.');
          }
          setGoogleOAuthSheetUrl(null);
          return { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Could not complete Google Sign-In.';
          setGoogleOAuthSheetUrl(null);
          pushToast({ title: 'Google Sign-In error', description: msg, variant: 'error' });
          return { ok: false, error: msg };
        }
      })();
      oauthCallbackTasksRef.current.set(callbackKey, task);
      return task;
    },
    [sb, pushToast]
  );

  useEffect(() => {
    if (!sb) {
      setAuthReady(true);
      return;
    }

    let active = true;
    void sb.auth.getSession().then(async ({ data, error }) => {
      if (error || (data?.session && !data.session.refresh_token)) {
        // Clear stale/invalid refresh token from local storage cleanly without global network errors
        if (isInvalidRefreshTokenError(error) || (data?.session && !data.session.refresh_token)) {
          await clearCorruptSupabaseSession(sb);
          if (active) void hydrateUserSession(null);
          return;
        }
        await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      if (active) void hydrateUserSession(data?.session?.user ?? null);
    }).catch(async () => {
      await clearCorruptSupabaseSession(sb);
      if (active) void hydrateUserSession(null);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (active) void hydrateUserSession(session?.user ?? null);
    });

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      void completeOAuthCallbackUrl(url);
    });

    void Linking.getInitialURL()
      .then((initial) => {
        if (initial) void completeOAuthCallbackUrl(initial);
      })
      .catch(() => {});

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      urlSub.remove();
    };
  }, [sb, hydrateUserSession, completeOAuthCallbackUrl]);

  // Own profile sync + AppState foreground last_seen & suspension refresh
  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;

    const refreshUser = async () => {
      try {
        const { data } = await sb.from('users').select('*').eq('id', uid).maybeSingle();
        if (data) {
          const profile = mapUserRow(data);
          setUserAccount(profile);
          setCurrencyState(profile.preferredCurrency);
        }
      } catch {
        // Transient network failure on resume/background; ignore cleanly.
      }
    };

    const updateLastSeen = () => {
      if (userAccount?.accountStatus === 'suspended') return;
      if (appStateRef.current !== 'active') return;
      void Promise.resolve(
        sb.from('users').update({ last_seen_at: new Date().toISOString() }).eq('id', uid)
      ).catch(() => {});
    };

    updateLastSeen();

    const channel = sb
      .channel(`sb-mob-user-${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users', filter: `id=eq.${uid}` },
        () => {
          void refreshUser();
        }
      )
      .subscribe();

    const interval = setInterval(() => {
      if (appStateRef.current !== 'active') return;
      void refreshUser();
      updateLastSeen();
    }, 45_000);

    const appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      appStateRef.current = nextState;
      if (nextState === 'active') {
        setLiveNotificationBanner(null);
        void refreshUser();
        updateLastSeen();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, userAccount?.accountStatus]);

  // Providers
  const refreshProviders = useCallback(async () => {
    if (!sb) return;
    try {
      const req =
        isSystemAdmin && adminViewActive
          ? sb.from('providers').select('*').limit(100)
          : sb
              .from('providers')
              .select('*')
              .or(`account_status.eq.active,owner_uid.eq.${firebaseUser?.uid ?? ''}`)
              .limit(100);
      const { data, error } = await req;
      if (!error && data) {
        setProviders(data.map(mapProviderRow));
      }
    } catch {
      // Transient network error while resuming/backgrounding
    } finally {
      setProvidersLoaded(true);
    }
  }, [sb, isSystemAdmin, adminViewActive, firebaseUser?.uid]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshProviders();
    const channel = sb
      .channel(`sb-mob-providers-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'providers' }, () => {
        void refreshProviders();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshProviders]);

  // Bookings
  const refreshBookings = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    try {
      const req =
        isSystemAdmin && adminViewActive
          ? sb.from('bookings').select('*').order('created_at', { ascending: false }).limit(100)
          : sb
              .from('bookings')
              .select('*')
              .or(`client_id.eq.${uid},provider_owner_uid.eq.${uid}`)
              .order('created_at', { ascending: false })
              .limit(100);
      const { data, error } = await req;
      if (!error && data) setBookings(data.map(mapBookingRow));
    } catch {
      // Transient network error while resuming/backgrounding
    } finally {
      setBookingsLoaded(true);
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshBookings();
    const channel = sb
      .channel(`sb-mob-bookings-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void refreshBookings();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshBookings]);

  // Conversations
  const refreshConversations = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    try {
      const { data, error } = await sb
        .from('conversations')
        .select('*')
        .or(`client_id.eq.${uid},provider_owner_uid.eq.${uid}`)
        .order('updated_at', { ascending: false })
        .limit(60);
      if (!error && data) setConversations(data.map(mapConversationRow));
    } catch {
      // Transient network error while resuming/backgrounding
    } finally {
      setConversationsLoaded(true);
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshConversations();
    const channel = sb
      .channel(`sb-mob-convs-${firebaseUser.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
        void refreshConversations();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, refreshConversations]);

  // Chat Last Seen RPC — keyed on a stable ID string so message updates do not churn the interval
  const chatLastSeenIdsKey = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (!uid || conversations.length === 0) return '';
    return Array.from(
      new Set(
        conversations
          .map((c) => (c.clientId === uid ? c.providerOwnerUid : c.clientId))
          .filter(Boolean)
      )
    )
      .sort()
      .join(',');
  }, [firebaseUser?.uid, conversations]);

  useEffect(() => {
    if (!sb || !firebaseUser?.uid || !chatLastSeenIdsKey) return;
    const otherIds = chatLastSeenIdsKey.split(',').filter(Boolean);
    if (otherIds.length === 0) return;

    const refreshLastSeen = async () => {
      if (appStateRef.current !== 'active') return;
      try {
        const { data, error } = await sb.rpc('get_chat_last_seen', { target_ids: otherIds });
        if (!error && Array.isArray(data)) {
          const map: Record<string, string | null> = {};
          for (const row of data) {
            const id = String((row as any).user_id || (row as any).id || '');
            if (id) map[id] = (row as any).last_seen_at ? String((row as any).last_seen_at) : null;
          }
          setChatLastSeenMap(map);
        }
      } catch {
        // Ignore if RPC not present or offline
      }
    };

    void refreshLastSeen();
    const t = setInterval(() => void refreshLastSeen(), 40_000);
    return () => clearInterval(t);
  }, [sb, firebaseUser?.uid, chatLastSeenIdsKey]);

  // Active Messages
  const refreshActiveMessages = useCallback(async () => {
    if (!sb || !activeConversationId) {
      setActiveMessages([]);
      setActiveMessagesLoaded(false);
      return;
    }
    try {
      const { data, error } = await sb
        .from('messages')
        .select('*')
        .eq('conversation_id', activeConversationId)
        .order('created_at', { ascending: false })
        .limit(80);
      if (!error && data) {
        const messages = data.slice().reverse().map(mapMessageRow);
        activeMessageCacheRef.current[activeConversationId] = messages;
        setActiveMessages(messages);
        setActiveMessagesLoaded(true);
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, activeConversationId]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding || !activeConversationId) {
      setActiveMessages([]);
      setActiveMessagesLoaded(false);
      return;
    }
    const cachedMessages = activeMessageCacheRef.current[activeConversationId];
    setActiveMessages(cachedMessages ?? []);
    setActiveMessagesLoaded(Boolean(cachedMessages));
    void refreshActiveMessages();
    const channel = sb
      .channel(`sb-mob-msgs-${activeConversationId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConversationId}`,
        },
        () => {
          void refreshActiveMessages();
        }
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, activeConversationId, refreshActiveMessages]);

  // Payment Requests
  const refreshPaymentRequests = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    try {
      const req =
        isSystemAdmin && adminViewActive
          ? sb.from('payment_requests').select('*').order('created_at', { ascending: false }).limit(100)
          : sb
              .from('payment_requests')
              .select('*')
              .or(`client_id.eq.${uid},provider_owner_uid.eq.${uid}`)
              .order('created_at', { ascending: false })
              .limit(100);
      const { data, error } = await req;
      if (!error && data) setPaymentRequests(data.map(mapPaymentRequestRow));
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshPaymentRequests();
    const channel = sb
      .channel(`sb-mob-pay-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_requests' }, () => {
        void refreshPaymentRequests();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshPaymentRequests]);

  // Provider Payout Account (for companion onboarding checklist & payouts)
  const refreshPayoutAccount = useCallback(async () => {
    if (!sb || !firebaseUser?.uid || activeRole !== 'provider') return;
    try {
      const { data } = await sb
        .from('provider_payout_accounts')
        .select('*')
        .eq('user_id', firebaseUser.uid)
        .maybeSingle();
      if (data) {
        setPayoutAccount({
          id: String(data.id || ''),
          providerId: String(data.provider_id || ''),
          userId: String(data.user_id || ''),
          mpesaPhone: String(data.mpesa_phone || ''),
          accountName: String(data.account_name || ''),
          verified: Boolean(data.verified),
          createdAt: String(data.created_at || ''),
          updatedAt: String(data.updated_at || ''),
        });
      } else {
        setPayoutAccount(null);
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid, activeRole]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding || activeRole !== 'provider') return;
    void refreshPayoutAccount();
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, activeRole, refreshPayoutAccount]);

  const refreshAllFeeds = useCallback(async () => {
    await Promise.all([
      refreshProviders(),
      refreshBookings(),
      refreshConversations(),
      refreshPaymentRequests(),
    ]);
  }, [refreshProviders, refreshBookings, refreshConversations, refreshPaymentRequests]);

  // Notifications
  const refreshNotifications = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    try {
      const { data, error } = await sb
        .from('notifications')
        .select('*')
        .eq('recipient_id', firebaseUser.uid)
        .order('created_at', { ascending: false })
        .limit(50);
      if (!error && data) {
        const list = data.map(mapNotificationRow);
        if (initialNotifBootedRef.current) {
          const newlyArrived = list.find((n) => !seenNotifIdsRef.current[n.id] && !n.read);
          if (newlyArrived) {
            const isInForeground = appStateRef.current === 'active';
            if (isInForeground) {
              // Never show the "New message" live notification banner while the user is inside the app
              if (newlyArrived.type !== 'message') {
                setLiveNotificationBanner(newlyArrived);
              }
            } else if (
              Platform.OS !== 'web' &&
              !scheduledLocalNotifIdsRef.current[newlyArrived.id]
            ) {
              // Ensure out-of-app notifications appear in the top OS shade even if remote FCM token wasn't available
              scheduledLocalNotifIdsRef.current[newlyArrived.id] = true;
              void Notifications.scheduleNotificationAsync({
                identifier: newlyArrived.id,
                content: {
                  title: newlyArrived.title || 'Cherry',
                  body: newlyArrived.body,
                  sound: (newlyArrived.type as string) === 'call' ? 'cherry_ringtone.wav' : true,
                  priority: Notifications.AndroidNotificationPriority.MAX,
                  data: {
                    type: newlyArrived.type,
                    conversationId: newlyArrived.relatedConversationId ?? undefined,
                    bookingId: newlyArrived.relatedBookingId ?? undefined,
                  },
                  ...(Platform.OS === 'android'
                    ? {
                        channelId:
                          newlyArrived.type === 'message'
                            ? 'messages_v2'
                            : (newlyArrived.type as string) === 'call'
                            ? 'calls_v5'
                            : 'bookings_v2',
                      }
                    : {}),
                },
                trigger: null,
              }).catch(() => {});
            }
          }
        }
        for (const n of list) seenNotifIdsRef.current[n.id] = true;
        initialNotifBootedRef.current = true;
        setNotifications(list);
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    void refreshNotifications();
    const channel = sb
      .channel(`sb-mob-notifs-${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `recipient_id=eq.${uid}` },
        () => {
          void refreshNotifications();
        }
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, refreshNotifications]);

  // Swipes
  const refreshSwipes = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    try {
      const { data, error } = await sb
        .from('swipes')
        .select('*')
        .eq('client_id', firebaseUser.uid)
        .limit(200);
      if (!error && data) {
        setSwipes(
          data.map((row) => ({
            id: String(row.id || ''),
            clientId: String(row.client_id || ''),
            providerId: String(row.provider_id || ''),
            direction: row.direction === 'right' ? 'right' : 'left',
            createdAt: String(row.created_at || new Date().toISOString()),
          }))
        );
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshSwipes();
  }, [authReady, firebaseUser?.uid, needsOnboarding, refreshSwipes]);

  const activeProvider = useMemo(() => {
    if (!firebaseUser?.uid) return null;
    return providers.find((p) => p.ownerUid === firebaseUser.uid) ?? null;
  }, [providers, firebaseUser?.uid]);

  const targetReviewProviderId = selectedProviderId || activeProvider?.id || null;

  // Selected or Active Companion Reviews
  const refreshSelectedReviews = useCallback(async () => {
    if (!sb || !targetReviewProviderId) {
      setProviderReviews([]);
      return;
    }
    try {
      const { data, error } = await sb
        .from('provider_reviews')
        .select('*')
        .eq('provider_id', targetReviewProviderId)
        .eq('verified_booking', true)
        .order('created_at', { ascending: false })
        .limit(30);
      if (!error && data) {
        setProviderReviews(
          data.map((row) => ({
            id: String(row.id || ''),
            clientId: String(row.client_id || ''),
            providerId: String(row.provider_id || targetReviewProviderId),
            clientName: String(row.client_name || 'Member'),
            rating: Number(row.rating || 5),
            date: String(row.created_at || new Date().toISOString()).slice(0, 10),
            comment: String(row.comment || ''),
            serviceTitle: String(row.service_title || ''),
            verifiedBooking: Boolean(row.verified_booking),
          }))
        );
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, targetReviewProviderId]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || !targetReviewProviderId) {
      setProviderReviews([]);
      return;
    }
    void refreshSelectedReviews();
    const channel = sb
      .channel(`sb-mob-reviews-${targetReviewProviderId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'provider_reviews',
          filter: `provider_id=eq.${targetReviewProviderId}`,
        },
        () => {
          void refreshSelectedReviews();
        }
      )
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, targetReviewProviderId, refreshSelectedReviews]);

  const refreshMySubmittedReviews = useCallback(async () => {
    const uid = firebaseUser?.uid;
    if (!sb || !uid) {
      setMySubmittedReviews({});
      return;
    }
    try {
      const { data, error } = await sb
        .from('provider_reviews')
        .select('id, rating')
        .eq('client_id', uid)
        .limit(200);
      if (!error && data) {
        const next: Record<string, number> = {};
        for (const row of data) {
          const id = String(row.id || '');
          if (id) next[id] = Number(row.rating || 5);
        }
        setMySubmittedReviews(next);
      }
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid) {
      setMySubmittedReviews({});
      return;
    }
    void refreshMySubmittedReviews();
  }, [sb, authReady, firebaseUser?.uid, refreshMySubmittedReviews]);

  // Reports
  const refreshReports = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) return;
    try {
      const req =
        isSystemAdmin && adminViewActive
          ? sb.from('reports').select('*').order('created_at', { ascending: false }).limit(100)
          : sb
              .from('reports')
              .select('*')
              .eq('reporter_id', firebaseUser.uid)
              .order('created_at', { ascending: false })
              .limit(30);
      const { data, error } = await req;
      if (!error && data) setReports(data.map(mapReportRow));
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshReports();
    const channel = sb
      .channel(`sb-mob-reports-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => {
        void refreshReports();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshReports]);

  // Suspension Appeals
  const refreshSuspensionAppeals = useCallback(async () => {
    if (!sb || !firebaseUser?.uid) {
      setSuspensionAppeals([]);
      return;
    }
    try {
      const query = sb
        .from('suspension_appeals')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      const { data, error } =
        isSystemAdmin && adminViewActive ? await query : await query.eq('user_id', firebaseUser.uid).limit(20);
      if (!error && data) setSuspensionAppeals(data.map(mapSuspensionAppealRow));
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid) {
      setSuspensionAppeals([]);
      return;
    }
    void refreshSuspensionAppeals();
    const channel = sb
      .channel(`sb-mob-appeals-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'suspension_appeals' }, () => {
        void refreshSuspensionAppeals();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, adminViewActive, refreshSuspensionAppeals]);

  // Admin All Users
  const refreshAllUsers = useCallback(async () => {
    if (!sb || !isSystemAdmin || !adminViewActive) {
      setAllUsers([]);
      return;
    }
    try {
      const { data, error } = await sb.from('users').select('*').limit(100);
      if (!error && data) setAllUsers(data.map(mapUserRow));
    } catch {
      // Transient network error while resuming/backgrounding
    }
  }, [sb, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || !isSystemAdmin || !adminViewActive) {
      setAllUsers([]);
      return;
    }
    void refreshAllUsers();
    const channel = sb
      .channel(`sb-mob-admin-users-${firebaseUser.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        void refreshAllUsers();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, isSystemAdmin, adminViewActive, refreshAllUsers]);

  // Incoming & Active Calls signaling
  useEffect(() => {
    if (!sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;

    const refreshCalls = async () => {
      try {
        const { data } = await sb
          .from('calls')
          .select('*')
          .or(`callee_id.eq.${uid},caller_id.eq.${uid}`)
          .in('status', ['ringing', 'connected'])
          .order('created_at', { ascending: false })
          .limit(5);

        const now = Date.now();
        const freshRinging = (data || []).find((row) => {
          if (row.callee_id !== uid || row.status !== 'ringing') return false;
          const createdMs = Date.parse(String(row.created_at || ''));
          return Number.isNaN(createdMs) || now - createdMs < 65_000;
        });

        if (freshRinging) {
          const ringingInvite = mapCallInviteRow(freshRinging);
          setIncomingCall(ringingInvite);
          if (
            appStateRef.current !== 'active' &&
            !scheduledCallNotifRef.current[freshRinging.id]
          ) {
            scheduledCallNotifRef.current[freshRinging.id] = true;
            void Notifications.scheduleNotificationAsync({
              identifier: `call_${freshRinging.id}`,
              content: {
                title: `Incoming ${freshRinging.mode === 'video' ? 'Video' : 'Voice'} Call`,
                body: `${freshRinging.caller_name || 'Companion'} is calling you on Cherry...`,
                data: { type: 'call', conversationId: freshRinging.conversation_id },
                sound: 'cherry_ringtone.wav',
                priority: Notifications.AndroidNotificationPriority.MAX,
                ...(Platform.OS === 'android' ? { channelId: 'calls_v5' } : {}),
              },
              trigger: null,
            }).then((notifId) => {
              activeCallNotifIdRef.current = notifId;
            }).catch(() => {});
          }
        } else {
          setIncomingCall(null);
          if (activeCallNotifIdRef.current) {
            const notifId = activeCallNotifIdRef.current;
            activeCallNotifIdRef.current = null;
            void Notifications.dismissNotificationAsync(notifId).catch(() => {});
          }
        }

        const currentActive = (data || []).find(
          (row) =>
            (row.status === 'connected' || (row.caller_id === uid && row.status === 'ringing')) &&
            Date.now() - Date.parse(String(row.created_at || '')) < 3_600_000
        );
        setActiveCall(currentActive ? mapCallInviteRow(currentActive) : null);
      } catch {
        // Transient network error while resuming/backgrounding
      }
    };

    void refreshCalls();
    const channel = sb
      .channel(`sb-mob-calls-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'calls' }, () => {
        void refreshCalls();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding]);

  // Native GPS Location
  const requestUserLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        const hub = NAIROBI_HUB_COORDS[selectedLocation] ?? NAIROBI_CENTER;
        setUserCoords(hub);
        setLocationLabel(
          selectedLocation === 'All Kenya'
            ? 'Kenya'
            : selectedLocation === 'All Nairobi'
            ? 'Nairobi CBD'
            : selectedLocation
        );
        pushToast({
          title: 'Using selected hub coordinates',
          description: 'Allow GPS permission in device settings for live distance.',
          variant: 'info',
        });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setLocationLabel('Your live GPS');
      pushToast({
        title: 'Live location updated',
        description: 'Companions sorted by distance from your device.',
        variant: 'success',
      });
    } catch {
      const hub = NAIROBI_HUB_COORDS[selectedLocation] ?? NAIROBI_CENTER;
      setUserCoords(hub);
      pushToast({
        title: 'Using Nairobi central hub',
        description: 'Could not read GPS right now.',
        variant: 'info',
      });
    }
  }, [pushToast, selectedLocation]);

  const getProviderDistanceKm = useCallback(
    (p: ProviderProfile): number => {
      const origin =
        userCoords ??
        NAIROBI_HUB_COORDS[selectedLocation] ??
        NAIROBI_HUB_COORDS[userAccount?.neighborhood ?? 'Westlands'] ??
        NAIROBI_CENTER;
      return calculateDistanceKm(origin.lat, origin.lng, p.lat, p.lng);
    },
    [userCoords, selectedLocation, userAccount?.neighborhood]
  );

  const setCurrency = useCallback(
    (next: CurrencyCode) => {
      setCurrencyState(next);
      if (sb && firebaseUser?.uid && userAccount) {
        void sb
          .from('users')
          .update({ preferred_currency: next, updated_at: new Date().toISOString() })
          .eq('id', firebaseUser.uid);
      }
    },
    [sb, firebaseUser?.uid, userAccount]
  );

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'KES' ? 'USD' : 'KES');
  }, [currency, setCurrency]);

  // Per-user visible conversations & active messages (respecting clear/delete timestamps)
  const visibleConversations = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return conversations;
    return conversations
      .filter((c) => {
        const isClient = c.clientId === uid;
        const hiddenAt = isClient ? c.hiddenByClientAt : c.hiddenByProviderAt;
        if (!hiddenAt) return true;
        return new Date(c.lastMessageAt).getTime() > new Date(hiddenAt).getTime();
      })
      .map((c) => {
        const isClient = c.clientId === uid;
        const clearedAt = isClient ? c.clearedByClientAt : c.clearedByProviderAt;
        if (clearedAt && new Date(c.lastMessageAt).getTime() <= new Date(clearedAt).getTime()) {
          return { ...c, lastMessageText: 'No messages yet' };
        }
        return c;
      });
  }, [conversations, firebaseUser?.uid]);

  const visibleActiveMessages = useMemo(() => {
    const uid = firebaseUser?.uid;
    if (!uid || !activeConversationId) return activeMessages;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv) return activeMessages;
    const clearedAt = conv.clientId === uid ? conv.clearedByClientAt : conv.clearedByProviderAt;
    if (!clearedAt) return activeMessages;
    const cutoffMs = new Date(clearedAt).getTime();
    return activeMessages.filter((m) => new Date(m.timestamp).getTime() > cutoffMs);
  }, [activeMessages, activeConversationId, conversations, firebaseUser?.uid]);

  // Counters
  const unreadClientMessages = useMemo(
    () =>
      visibleConversations
        .filter((c) => c.clientId === firebaseUser?.uid)
        .reduce((acc, c) => acc + c.unreadByClient, 0),
    [visibleConversations, firebaseUser?.uid]
  );

  const unreadProviderMessages = useMemo(
    () =>
      visibleConversations
        .filter((c) => c.providerOwnerUid === firebaseUser?.uid)
        .reduce((acc, c) => acc + c.unreadByProvider, 0),
    [visibleConversations, firebaseUser?.uid]
  );

  const unreadClientNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.type !== 'message' &&
          n.recipientRole === 'client' &&
          n.recipientId === firebaseUser?.uid &&
          !n.read
      ).length,
    [notifications, firebaseUser?.uid]
  );

  const unreadProviderNotifications = useMemo(
    () =>
      notifications.filter(
        (n) =>
          n.type !== 'message' &&
          n.recipientRole === 'provider' &&
          n.recipientId === firebaseUser?.uid &&
          !n.read
      ).length,
    [notifications, firebaseUser?.uid]
  );

  const pendingProviderRequestsCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.providerOwnerUid === firebaseUser?.uid && b.status === 'pending'
      ).length,
    [bookings, firebaseUser?.uid]
  );

  const pendingAdminVerificationsCount = useMemo(
    () => providers.filter((p) => p.verificationStatus === 'pending').length,
    [providers]
  );

  const openAdminReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
    [reports]
  );

  // Navigation
  const navigateClient = useCallback(
    (
      route: ClientRoute,
      options?: { providerId?: string; search?: string; category?: string; conversationId?: string }
    ) => {
      if (options?.providerId) setSelectedProviderId(options.providerId);
      if (options?.search !== undefined) setExploreSearchQuery(options.search);
      if (options?.category !== undefined) setExploreCategoryFilter(options.category);
      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setMobileChatOpen(route === 'messages' ? options?.conversationId !== undefined : false);
      setClientRoute(route);
      setBookingModalProviderId(null);
      setReportTarget(null);
      setEmergencyModalOpenState(false);
    },
    []
  );

  const navigateProvider = useCallback(
    (route: ProviderRoute, options?: { conversationId?: string }) => {
      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setMobileChatOpen(route === 'messages' ? options?.conversationId !== undefined : false);
      setProviderRoute(route);
      setBookingModalProviderId(null);
      setReportTarget(null);
      setEmergencyModalOpenState(false);
    },
    []
  );

  const navigateAdmin = useCallback((route: AdminRoute) => {
    setAdminRoute(route);
    setBookingModalProviderId(null);
    setReportTarget(null);
    setEmergencyModalOpenState(false);
  }, []);

  const openConversation = useCallback((conversationId: string) => {
    setActiveConversationId(conversationId);
    setMobileChatOpen(true);
  }, []);

  const closeMobileChat = useCallback(() => {
    setMobileChatOpen(false);
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || !sb || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    let cancelled = false;
    let registering = false;
    let lastRegisteredAt = 0;

    const registerPushToken = async (force = false) => {
      if (cancelled || registering) return;
      if (!force && expoPushTokenRef.current && Date.now() - lastRegisteredAt < 5 * 60_000) {
        return;
      }
      registering = true;
      try {
        await ensureAndroidNotificationChannels();

        const current = await Notifications.getPermissionsAsync();
        const permission = current.granted
          ? current
          : await Notifications.requestPermissionsAsync({
              ios: {
                allowAlert: true,
                allowBadge: true,
                allowSound: true,
              },
            });
        if (!permission.granted || cancelled) return;

        const tokenResponse = await Notifications.getExpoPushTokenAsync({
          projectId: 'cf5da71c-6a86-4e0e-bc74-fc52bb7651d3',
        });
        if (cancelled) return;
        expoPushTokenRef.current = tokenResponse.data;
        lastRegisteredAt = Date.now();
        const { error } = await sb.from('push_tokens').upsert(
          {
            user_id: firebaseUser.uid,
            expo_push_token: tokenResponse.data,
            platform: Platform.OS,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,expo_push_token' }
        );
        if (error) console.warn('Could not register Cherry push notifications:', error.message);
      } catch (error) {
        console.warn('Could not set up Cherry push notifications:', error);
      } finally {
        registering = false;
      }
    };

    void registerPushToken(true);

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      // Users can grant notification permission in system Settings while Cherry
      // is backgrounded. Retry token registration when they return (throttled).
      if (nextState === 'active') void registerPushToken(false);
    });

    return () => {
      cancelled = true;
      appStateSubscription.remove();
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding]);

  const handledNotifResponseIdsRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (Platform.OS === 'web' || !authReady || !firebaseUser?.uid) return;
    const handleResponse = (response: Notifications.NotificationResponse) => {
      const responseId = response?.notification?.request?.identifier;
      if (responseId) {
        if (handledNotifResponseIdsRef.current[responseId]) return;
        handledNotifResponseIdsRef.current[responseId] = true;
      }
      const data = response.notification.request.content.data || {};
      const conversationId = data.conversationId;
      const bookingId = data.bookingId;
      if (typeof conversationId === 'string' && conversationId) {
        if (activeRole === 'provider') {
          navigateProvider('messages', { conversationId });
        } else if (activeRole === 'admin') {
          navigateAdmin('overview');
        } else {
          navigateClient('messages', { conversationId });
        }
        return;
      }
      if (typeof bookingId === 'string' && bookingId) {
        if (activeRole === 'provider') {
          navigateProvider('bookings');
        } else if (activeRole === 'admin') {
          navigateAdmin('bookings');
        } else {
          navigateClient('bookings');
        }
        return;
      }
      if (activeRole === 'provider') {
        navigateProvider('notifications');
      } else if (activeRole === 'admin') {
        navigateAdmin('overview');
      } else {
        navigateClient('notifications');
      }
    };
    const subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);
    void Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) handleResponse(response);
      })
      .catch(() => {});
    return () => subscription.remove();
  }, [authReady, firebaseUser?.uid, activeRole, navigateProvider, navigateAdmin, navigateClient]);

  const goBack = useCallback(
    (fallbackClientRoute: ClientRoute = 'home') => {
      if (mobileChatOpen) {
        setMobileChatOpen(false);
        return;
      }
      if (activeRole === 'provider') {
        navigateProvider('dashboard');
      } else if (activeRole === 'admin') {
        navigateAdmin('overview');
      } else {
        navigateClient(fallbackClientRoute);
      }
    },
    [mobileChatOpen, activeRole, navigateProvider, navigateAdmin, navigateClient]
  );

  const openBookingModal = useCallback((providerId: string) => {
    const provider = providers.find((p) => p.id === providerId);
    if (
      provider &&
      !isProviderPubliclyVisible(provider) &&
      provider.ownerUid !== firebaseUser?.uid &&
      !isSystemAdmin
    ) {
      pushToast({
        title: 'Booking unavailable',
        description: 'This companion profile is not currently accepting bookings.',
        variant: 'warning',
      });
      return;
    }
    setBookingModalProviderId(providerId);
  }, [providers, firebaseUser?.uid, isSystemAdmin, pushToast]);

  const closeBookingModal = useCallback(() => {
    setBookingModalProviderId(null);
  }, []);

  const openReportModal = useCallback((target: ReportTarget) => {
    setReportTarget(target);
  }, []);

  const closeReportModal = useCallback(() => {
    setReportTarget(null);
  }, []);

  const setEmergencyModalOpen = useCallback((open: boolean) => {
    setEmergencyModalOpenState(open);
  }, []);

  const openLegalModal = useCallback((tab: 'terms' | 'guidelines') => {
    setLegalModalTab(tab);
  }, []);

  const closeLegalModal = useCallback(() => {
    setLegalModalTab(null);
  }, []);

  // Keep native Google authentication inside Cherry with Google's account picker.
  const openGoogleOAuthSheet = useCallback(async () => {
    if (!sb) {
      pushToast({
        title: 'Supabase not configured',
        description: 'Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.',
        variant: 'warning',
      });
      return;
    }

    if (Platform.OS === 'web') {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: googleOAuthRedirectUri,
          queryParams: { prompt: 'select_account' },
        },
      });
      if (error) {
        pushToast({ title: 'Google sign-in interrupted', description: error.message, variant: 'error' });
      }
      return;
    }

    setGoogleOAuthSheetUrl('native-google-account-picker');
  }, [sb, googleOAuthRedirectUri, pushToast]);

  const closeGoogleOAuthSheet = useCallback(() => {
    setGoogleOAuthSheetUrl(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<{ ok: boolean; error?: string; cancelled?: boolean }> => {
    if (!sb) return { ok: false, error: 'Supabase is not configured.' };
    if (!googleSignin) {
      return {
        ok: false,
        error: 'Expo Go does not include Google Sign-In. Install the Cherry development or preview APK to use Google. Email and password sign-in still work here.',
      };
    }
    const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
    if (!webClientId) {
      return {
        ok: false,
        error: 'Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to apps/mobile/.env before using Google sign-in.',
      };
    }

    setGoogleOAuthInitializing(true);
    try {
      googleSignin.configure({
        webClientId,
        iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
        offlineAccess: false,
      });
      if (Platform.OS === 'android') await googleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      // Clear Cherry's cached Google selection so Google presents its account picker each time.
      try { await googleSignin.signOut(); } catch { /* No cached Google session yet. */ }

      const response = await googleSignin.signIn();
      if (response.type === 'cancelled') return { ok: false, cancelled: true };
      const idToken = response.data.idToken;
      if (!idToken) throw new Error('Google did not return an ID token. Check the Web OAuth client ID.');

      const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: idToken });
      if (error) throw error;
      setGoogleOAuthSheetUrl(null);
      return { ok: true };
    } catch (err: unknown) {
      const googleError = err as { code?: string; message?: string };
      const errorMessage = googleError.message || '';
      if (googleError.code === '10' || /DEVELOPER_ERROR|developer_error/i.test(errorMessage)) {
        return {
          ok: false,
          error: Platform.OS === 'android'
            ? 'Google rejected this Cherry build (DEVELOPER_ERROR). In Google Cloud, the Android OAuth client must use package com.cherrykenya.app and the SHA-1 fingerprint for this exact APK signing key. Also verify the Web client ID belongs to the same Google Cloud project.'
            : 'Google rejected this Cherry build (DEVELOPER_ERROR). Check the iOS OAuth client, bundle ID, URL scheme, and Web client ID in the same Google Cloud project.',
        };
      }
      return { ok: false, error: err instanceof Error ? err.message : 'Google sign-in failed. Please try again.' };
    } finally {
      setGoogleOAuthInitializing(false);
    }
  }, [sb]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!sb) return { ok: false, error: 'Supabase is not configured.' };
      const { error } = await sb.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) return { ok: false, error: error.message };
      setGoogleOAuthSheetUrl(null);
      return { ok: true };
    },
    [sb]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!sb) return { ok: false, error: 'Supabase is not configured.' };
      const { data, error } = await sb.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { emailRedirectTo: googleOAuthRedirectUri },
      });
      if (error) return { ok: false, error: error.message };
      if (!data.session) {
        return { ok: true, needsConfirmation: true };
      }
      setGoogleOAuthSheetUrl(null);
      return { ok: true };
    },
    [sb, googleOAuthRedirectUri]
  );

  const completeOnboarding = useCallback(
    async (payload: {
      role: 'client' | 'provider';
      displayName: string;
      neighborhood: string;
      age: number;
      bio?: string;
      phone?: string;
    }) => {
      if (!sb) return;
      const { data: sessionRes, error: authUserErr } = await sb.auth.getUser();
      const user = sessionRes.user;
      if (authUserErr || !user) {
        pushToast({
          title: 'Session expired',
          description: authUserErr?.message || 'Please sign in again to finish creating your account.',
          variant: 'error',
        });
        return;
      }

      setOnboardingSaving(true);
      try {
        const cleanName = payload.displayName.trim().slice(0, 80) || 'Cherry Member';
        const initials =
          cleanName
            .split(' ')
            .filter(Boolean)
            .map((w) => w[0]?.toUpperCase())
            .slice(0, 2)
            .join('') || 'CH';

        const coords = NAIROBI_HUB_COORDS[payload.neighborhood] ?? NAIROBI_CENTER;
        const nowIso = new Date().toISOString();
        const avatarMeta =
          typeof user.user_metadata?.avatar_url === 'string'
            ? user.user_metadata.avatar_url
            : typeof user.user_metadata?.picture === 'string'
            ? user.user_metadata.picture
            : null;

        const { data: existingUser, error: existingUserErr } = await sb
          .from('users')
          .select('id')
          .eq('id', user.id)
          .maybeSingle();

        if (existingUserErr) {
          pushToast({
            title: 'Could not verify account',
            description: existingUserErr.message,
            variant: 'error',
          });
          return;
        }

        const userWriteRes = existingUser
          ? await sb
              .from('users')
              .update({
                role: payload.role,
                display_name: cleanName,
                email: (user.email || '').slice(0, 160),
                phone: (payload.phone || '').slice(0, 40),
                initials,
                avatar_url: avatarMeta ? avatarMeta.slice(0, 500) : null,
                neighborhood: payload.neighborhood,
                city: getKenyaCityLabel(payload.neighborhood),
                bio: (payload.bio || '').trim().slice(0, 600),
                preferred_currency: currency,
                updated_at: nowIso,
              })
              .eq('id', user.id)
          : await sb.from('users').insert({
              id: user.id,
              role: payload.role,
              display_name: cleanName,
              email: (user.email || '').slice(0, 160),
              phone: (payload.phone || '').slice(0, 40),
              initials,
              avatar_url: avatarMeta ? avatarMeta.slice(0, 500) : null,
              neighborhood: payload.neighborhood,
              city: getKenyaCityLabel(payload.neighborhood),
              bio: (payload.bio || '').trim().slice(0, 600),
              age_confirmed: true,
              is_verified: false,
              account_status: 'active',
              preferred_currency: currency,
              saved_provider_ids: [],
              recently_viewed_ids: [],
              blocked_ids: [],
              privacy: {
                discreetBillingDescriptor: true,
                hideLastSeen: false,
                requireMutualLocationConsent: true,
                allowProfilePreviewToProviders: true,
              },
              security: {
                twoFactorEnabled: false,
                loginAlerts: true,
                autoLockMinutes: 30,
              },
              trusted_contact: { name: '', phone: '' },
              created_at: nowIso,
              updated_at: nowIso,
            });

        const userInsertErr = userWriteRes.error;
        if (userInsertErr) {
          pushToast({
            title: 'Could not save account',
            description: userInsertErr.message,
            variant: 'error',
          });
          return;
        }

        if (payload.role === 'provider') {
          const { data: existingProvider, error: existingProviderErr } = await sb
            .from('providers')
            .select('id')
            .eq('id', user.id)
            .maybeSingle();

          if (existingProviderErr) {
            pushToast({
              title: 'Could not verify companion profile',
              description: existingProviderErr.message,
              variant: 'error',
            });
            return;
          }

          const provWriteRes = existingProvider
            ? await sb
                .from('providers')
                .update({
                  display_name: cleanName,
                  age: Math.max(18, Math.min(99, payload.age)),
                  headline: cleanName,
                  short_bio: (payload.bio?.trim() || '').slice(0, 320),
                  full_bio: (payload.bio?.trim() || '').slice(0, 2000),
                  neighborhood: payload.neighborhood,
                  city: getKenyaCityLabel(payload.neighborhood),
                  lat: coords.lat,
                  lng: coords.lng,
                  updated_at: nowIso,
                })
                .eq('id', user.id)
            : await sb.from('providers').insert({
                id: user.id,
                owner_uid: user.id,
                display_name: cleanName,
                age: Math.max(18, Math.min(99, payload.age)),
                headline: cleanName,
                short_bio: (payload.bio?.trim() || '').slice(0, 320),
                full_bio: (payload.bio?.trim() || '').slice(0, 2000),
                neighborhood: payload.neighborhood,
                city: getKenyaCityLabel(payload.neighborhood),
                lat: coords.lat,
                lng: coords.lng,
                starting_price_kes: 0,
                rating: 0,
                review_count: 0,
                profile_views: 0,
                is_online: false,
                availability_label: 'Inactive · Complete profile',
                is_featured: false,
                is_discreet_portfolio: false,
                verification_status: 'pending',
                account_status: 'active',
                joined_date: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
                response_time: 'New member',
                languages: [],
                service_areas: [payload.neighborhood],
                durations: [],
                boundaries: [],
                categories: [],
                photos: [],
                services: [],
                availability: createDefaultWeeklyAvailability(),
                cancellation_policy: '',
                created_at: nowIso,
                updated_at: nowIso,
              });

          const provInsertErr = provWriteRes.error;
          if (provInsertErr) {
            pushToast({
              title: 'Could not save companion profile',
              description: provInsertErr.message,
              variant: 'error',
            });
            return;
          }
        }

        await hydrateUserSession(user);
        if (payload.role === 'provider') setProviderRoute('profile');
        else setClientRoute('home');
        pushToast({
          title: 'Account created',
          description: `Welcome to Cherry Kenya, ${cleanName}.`,
          variant: 'success',
        });
      } finally {
        setOnboardingSaving(false);
      }
    },
    [sb, currency, pushToast, hydrateUserSession]
  );

  const setAdminMode = useCallback(
    (enabled: boolean) => {
      if (!isSystemAdmin) return;
      setAdminViewActive(enabled);
      if (enabled) setAdminRoute('overview');
    },
    [isSystemAdmin]
  );

  const logout = useCallback(async () => {
    if (!sb) return;
    const token = expoPushTokenRef.current;
    if (token && firebaseUser?.uid) {
      await sb.from('push_tokens').delete().eq('user_id', firebaseUser.uid).eq('expo_push_token', token);
      expoPushTokenRef.current = null;
    }
    await sb.auth.signOut();
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [sb, firebaseUser?.uid, pushToast]);

  const requestSignOut = useCallback(() => {
    setSignOutConfirmOpen(true);
  }, []);

  const cancelSignOut = useCallback(() => {
    setSignOutConfirmOpen(false);
  }, []);

  const confirmSignOut = useCallback(async () => {
    setSignOutConfirmOpen(false);
    await logout();
  }, [logout]);

  const navigateProviderProfileSection = useCallback(
    (sec: ProfileCompletionSection) => {
      setProviderEditorFocusSection(sec);
      navigateProvider('profile');
    },
    [navigateProvider]
  );

  // Client Actions
  const toggleSaveProvider = useCallback(
    async (providerId: string) => {
      if (!sb || !firebaseUser?.uid || !userAccount) return;
      const exists = userAccount.savedProviderIds.includes(providerId);
      const next = exists
        ? userAccount.savedProviderIds.filter((id) => id !== providerId)
        : [providerId, ...userAccount.savedProviderIds].slice(0, 100);
      setUserAccount((prev) => (prev ? { ...prev, savedProviderIds: next } : prev));
      const { error } = await sb
        .from('users')
        .update({ saved_provider_ids: next, updated_at: new Date().toISOString() })
        .eq('id', firebaseUser.uid);
      if (!error) {
        pushToast({
          title: exists ? 'Removed from favorites' : 'Saved to favorites',
          variant: 'info',
        });
      }
    },
    [sb, firebaseUser?.uid, userAccount, pushToast]
  );

  const viewProviderProfile = useCallback(
    (providerId: string) => {
      const targetProvider = providers.find((p) => p.id === providerId);
      if (
        targetProvider &&
        !isProviderPubliclyVisible(targetProvider) &&
        targetProvider.ownerUid !== firebaseUser?.uid &&
        !isSystemAdmin
      ) {
        pushToast({
          title: 'Companion unavailable',
          description: 'This companion profile is not publicly visible yet.',
          variant: 'info',
        });
        return;
      }

      setSelectedProviderId(providerId);
      setClientRoute('provider-detail');
      setMobileChatOpen(false);
      if (sb && firebaseUser?.uid && userAccount) {
        const nextRecent = [
          providerId,
          ...userAccount.recentlyViewedIds.filter((id) => id !== providerId),
        ].slice(0, 12);
        void sb
          .from('users')
          .update({ recently_viewed_ids: nextRecent, updated_at: new Date().toISOString() })
          .eq('id', firebaseUser.uid);
        void sb.rpc('increment_provider_views', { p_provider_id: providerId });
      }
    },
    [sb, firebaseUser?.uid, userAccount, providers, isSystemAdmin, pushToast]
  );

  const recordSwipe = useCallback(
    async (providerId: string, direction: 'left' | 'right') => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid) return;
      const swipeId = `${uid}_${providerId}`;
      const createdAt = new Date().toISOString();
      setSwipes((prev) => [
        ...prev.filter((s) => s.id !== swipeId),
        { id: swipeId, clientId: uid, providerId, direction, createdAt },
      ]);
      await sb.from('swipes').upsert(
        {
          id: swipeId,
          client_id: uid,
          provider_id: providerId,
          direction,
          created_at: createdAt,
        },
        { onConflict: 'id' }
      );
      if (direction === 'right' && userAccount && !userAccount.savedProviderIds.includes(providerId)) {
        const nextSaved = [providerId, ...userAccount.savedProviderIds].slice(0, 100);
        setUserAccount((prev) => (prev ? { ...prev, savedProviderIds: nextSaved } : prev));
        await sb
          .from('users')
          .update({ saved_provider_ids: nextSaved, updated_at: new Date().toISOString() })
          .eq('id', uid);
      }
    },
    [sb, firebaseUser?.uid, userAccount]
  );

  const updateClientProfile = useCallback(
    async (patch: Partial<ClientProfile>) => {
      if (!sb || !firebaseUser?.uid) return;
      const allowedPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.displayName !== undefined) allowedPatch.display_name = patch.displayName;
      if (patch.phone !== undefined) allowedPatch.phone = patch.phone;
      if (patch.initials !== undefined) allowedPatch.initials = patch.initials;
      if (patch.avatarUrl !== undefined) allowedPatch.avatar_url = patch.avatarUrl;
      if (patch.neighborhood !== undefined) allowedPatch.neighborhood = patch.neighborhood;
      if (patch.city !== undefined) allowedPatch.city = patch.city;
      if (patch.bio !== undefined) allowedPatch.bio = patch.bio;
      if (patch.preferredCurrency !== undefined) allowedPatch.preferred_currency = patch.preferredCurrency;
      if (patch.savedProviderIds !== undefined) allowedPatch.saved_provider_ids = patch.savedProviderIds;
      if (patch.recentlyViewedIds !== undefined) allowedPatch.recently_viewed_ids = patch.recentlyViewedIds;
      if (patch.blockedIds !== undefined) allowedPatch.blocked_ids = patch.blockedIds;
      if (patch.privacy !== undefined) allowedPatch.privacy = patch.privacy;
      if (patch.security !== undefined) allowedPatch.security = patch.security;
      if (patch.trustedContact !== undefined) allowedPatch.trusted_contact = patch.trustedContact;

      const { error } = await sb.from('users').update(allowedPatch).eq('id', firebaseUser.uid);
      if (!error) {
        setUserAccount((prev) => (prev ? { ...prev, ...patch } : prev));
        pushToast({ title: 'Profile settings saved', variant: 'success' });
      } else {
        pushToast({ title: 'Could not save settings', description: error.message, variant: 'error' });
      }
    },
    [sb, firebaseUser?.uid, pushToast]
  );

  const submitBookingRequest = useCallback(
    async (input: CreateBookingInput): Promise<Booking | null> => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid || !userAccount) return null;
      const provider = providers.find((p) => p.id === input.providerId);
      if (!provider || (!isProviderPubliclyVisible(provider) && provider.ownerUid !== uid && !isSystemAdmin)) {
        pushToast({
          title: 'Booking unavailable',
          description: 'This companion profile is not currently accepting bookings.',
          variant: 'warning',
        });
        return null;
      }
      const service =
        provider?.services.find((s) => s.id === input.serviceId) ??
        provider?.services[0] ??
        (provider && provider.startingPriceKes > 0
          ? {
              id: `companion-session-${provider.id}`,
              title: 'Companion session',
              category: 'Companionship',
              description: 'A companion session at the listed hourly rate.',
              hourlyRateKes: provider.startingPriceKes,
              minHours: 1,
            }
          : undefined);
      if (!service) {
        pushToast({
          title: 'Booking unavailable',
          description: 'This companion needs to add an hourly rate before bookings can be submitted.',
          variant: 'warning',
        });
        return null;
      }

      const subtotalKes = service.hourlyRateKes * input.durationHours;
      const platformFeeKes = Math.round(subtotalKes * 0.12);
      const totalAmountKes = subtotalKes + platformFeeKes;
      const providerPayoutKes = Math.round(subtotalKes * 0.9);
      const bookingId = generateId('bk');
      const referenceCode = generateRefCode();
      const coords =
        userCoords ??
        NAIROBI_HUB_COORDS[userAccount.neighborhood] ??
        NAIROBI_HUB_COORDS[provider.neighborhood] ??
        NAIROBI_CENTER;

      const forcedLocationSharing = {
        clientConsent: true,
        providerConsent: true,
        forcedOnBooking: true,
        clientLat: Number(coords.lat.toFixed(5)),
        clientLng: Number(coords.lng.toFixed(5)),
        lastUpdated: new Date().toISOString(),
      };
      const nowIso = new Date().toISOString();
      const primaryPhoto = getPrimaryPhoto(provider);

      const { error } = await sb.from('bookings').insert({
        id: bookingId,
        reference_code: referenceCode,
        client_id: uid,
        client_name: userAccount.displayName,
        client_initials: userAccount.initials,
        provider_id: provider.id,
        provider_owner_uid: provider.ownerUid,
        provider_name: provider.displayName,
        provider_photo: primaryPhoto ?? null,
        provider_neighborhood: provider.neighborhood,
        service_id: service.id,
        service_title: service.title,
        date: input.date,
        time: input.time,
        duration_hours: input.durationHours,
        hourly_rate_kes: service.hourlyRateKes,
        subtotal_kes: subtotalKes,
        platform_fee_kes: platformFeeKes,
        total_amount_kes: totalAmountKes,
        provider_payout_kes: providerPayoutKes,
        meeting_arrangement: input.meetingArrangement,
        venue_notes: (input.venueNotes.trim() || `${provider.neighborhood} — Public hospitality venue`).slice(0, 300),
        client_notes: input.clientNotes.trim().slice(0, 500),
        status: 'pending',
        location_sharing: forcedLocationSharing,
        escrow_status: 'unpaid',
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (error) {
        pushToast({ title: 'Could not submit booking', description: error.message, variant: 'warning' });
        return null;
      }

      await sb.from('notifications').insert([
        {
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: provider.ownerUid,
          recipient_role: 'provider',
          type: 'booking_request',
          title: `New booking request from ${userAccount.displayName}`,
          body: `${service.title} · Live location automatically enabled for ${provider.neighborhood}.`,
          read: false,
          related_booking_id: bookingId,
          created_at: nowIso,
          updated_at: nowIso,
        },
        {
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: uid,
          recipient_role: 'client',
          type: 'booking_request',
          title: 'Request sent & location enabled',
          body: `Reference ${referenceCode} sent to ${provider.displayName}.`,
          read: false,
          related_booking_id: bookingId,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ]);

      void refreshBookings();
      pushToast({
        title: 'Booking submitted',
        description: `${referenceCode} sent to ${provider.displayName}.`,
        variant: 'success',
      });
      return {
        id: bookingId,
        referenceCode,
        clientId: uid,
        clientName: userAccount.displayName,
        clientInitials: userAccount.initials,
        providerId: provider.id,
        providerOwnerUid: provider.ownerUid,
        providerName: provider.displayName,
        providerPhoto: primaryPhoto,
        providerNeighborhood: provider.neighborhood,
        serviceId: service.id,
        serviceTitle: service.title,
        date: input.date,
        time: input.time,
        durationHours: input.durationHours,
        hourlyRateKes: service.hourlyRateKes,
        subtotalKes,
        platformFeeKes,
        totalAmountKes,
        providerPayoutKes,
        meetingArrangement: input.meetingArrangement,
        venueNotes: input.venueNotes,
        clientNotes: input.clientNotes,
        status: 'pending',
        locationSharing: forcedLocationSharing,
        escrowStatus: 'unpaid',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    },
    [sb, firebaseUser?.uid, userAccount, providers, userCoords, pushToast, refreshBookings]
  );

  const acceptBookingRequest = useCallback(
    async (bookingId: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!sb || !uid || !target) return;
      const nowIso = new Date().toISOString();
      const { error } = await sb
        .from('bookings')
        .update({ status: 'confirmed', updated_at: nowIso })
        .eq('id', bookingId);
      if (!error) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: target.clientId,
          recipient_role: 'client',
          type: 'booking_accepted',
          title: `${target.providerName} accepted your request`,
          body: `${target.serviceTitle} (${target.referenceCode}) is confirmed for ${target.date}.`,
          read: false,
          related_booking_id: target.id,
          created_at: nowIso,
          updated_at: nowIso,
        });
        void refreshBookings();
        pushToast({ title: 'Request accepted', description: `${target.clientName} notified.`, variant: 'success' });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const rejectBookingRequest = useCallback(
    async (bookingId: string, reason?: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!sb || !uid || !target) return;
      const cleaned = (reason?.trim() || 'Unavailable for the requested time window.').slice(0, 300);
      const nowIso = new Date().toISOString();
      const { error } = await sb
        .from('bookings')
        .update({ status: 'rejected', rejection_reason: cleaned, updated_at: nowIso })
        .eq('id', bookingId);
      if (!error) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: target.clientId,
          recipient_role: 'client',
          type: 'booking_rejected',
          title: `Request declined by ${target.providerName}`,
          body: `${target.referenceCode}: ${cleaned}`,
          read: false,
          related_booking_id: target.id,
          created_at: nowIso,
          updated_at: nowIso,
        });
        void refreshBookings();
        pushToast({ title: 'Request declined', variant: 'info' });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const updateBookingStatus = useCallback(
    async (bookingId: string, nextStatus: BookingStatus) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!sb || !uid || !target) return;
      const nowIso = new Date().toISOString();
      const { error } = await sb
        .from('bookings')
        .update({ status: nextStatus, updated_at: nowIso })
        .eq('id', bookingId);
      if (!error) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: target.clientId,
          recipient_role: 'client',
          type: nextStatus === 'completed' ? 'booking_completed' : 'booking_confirmed',
          title: `Booking ${target.referenceCode} updated`,
          body: `Status changed to ${nextStatus.replace('_', ' ')} by ${target.providerName}.`,
          read: false,
          related_booking_id: target.id,
          created_at: nowIso,
          updated_at: nowIso,
        });
        void refreshBookings();
        pushToast({ title: 'Booking updated', variant: 'success' });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const cancelBooking = useCallback(
    async (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!sb || !uid || !target) return;
      const note = (reason.trim() || `Cancelled by ${by}.`).slice(0, 300);
      const nowIso = new Date().toISOString();
      const { error } = await sb
        .from('bookings')
        .update({
          status: 'cancelled',
          cancellation_reason: note,
          cancelled_by: by,
          location_sharing: { clientConsent: false, providerConsent: false },
          updated_at: nowIso,
        })
        .eq('id', bookingId);
      if (!error) {
        void refreshBookings();
        pushToast({ title: 'Booking cancelled', variant: 'warning' });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const toggleLocationConsent = useCallback(
    async (bookingId: string, _party: 'client' | 'provider') => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!sb || !target) return;
      await requestUserLocation();
      const coords =
        userCoords ??
        (target.locationSharing.clientLat && target.locationSharing.clientLng
          ? { lat: target.locationSharing.clientLat, lng: target.locationSharing.clientLng }
          : NAIROBI_HUB_COORDS[target.providerNeighborhood] ?? NAIROBI_CENTER);
      const nextSharing = {
        clientConsent: true,
        providerConsent: true,
        forcedOnBooking: true,
        clientLat: Number(coords.lat.toFixed(5)),
        clientLng: Number(coords.lng.toFixed(5)),
        lastUpdated: new Date().toISOString(),
      };
      const { error } = await sb
        .from('bookings')
        .update({ location_sharing: nextSharing, updated_at: new Date().toISOString() })
        .eq('id', bookingId);
      if (!error) {
        void refreshBookings();
        pushToast({ title: 'Live location refreshed', variant: 'info' });
      }
    },
    [sb, bookings, userCoords, requestUserLocation, pushToast, refreshBookings]
  );

  const submitReview = useCallback(
    async (bookingId: string, rating: number, comment: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      const prov = providers.find((p) => p.id === target?.providerId);
      const cleanComment = comment.trim().slice(0, 800);
      const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 0)));
      if (!sb || !uid || !target || !prov) return;
      if (target.clientId !== uid || (target.status !== 'completed' && target.escrowStatus !== 'released')) {
        pushToast({
          title: 'Review not available',
          description: 'You can leave a review after the booking is completed or escrow funds are released.',
          variant: 'warning',
        });
        return;
      }
      if (!cleanComment) {
        pushToast({
          title: 'Feedback required',
          description: 'Please write a short review before submitting.',
          variant: 'warning',
        });
        return;
      }

      const reviewId = `rev_bk_${bookingId}`;
      const nameParts = (target.clientName || 'Member').trim().split(/\s+/);
      const displayClientName = nameParts[1] ? `${nameParts[0]} ${nameParts[1][0]}.` : nameParts[0];

      const { error } = await sb.from('provider_reviews').insert({
        id: reviewId,
        provider_id: prov.id,
        client_id: uid,
        client_name: displayClientName,
        rating: safeRating,
        comment: cleanComment,
        service_title: target.serviceTitle,
        verified_booking: true,
      });
      if (error && error.code !== '23505') {
        pushToast({
          title: 'Could not publish review',
          description: error.message,
          variant: 'warning',
        });
        return;
      }

      setMySubmittedReviews((prev) => ({ ...prev, [reviewId]: safeRating }));
      await sb
        .from('bookings')
        .update({ review_submitted: true, updated_at: new Date().toISOString() })
        .eq('id', bookingId);
      void refreshBookings();
      void refreshProviders();
      void refreshSelectedReviews();
      pushToast({
        title: error?.code === '23505' ? 'Review already submitted' : 'Review published',
        description: `Thank you for leaving feedback for ${target.providerName}.`,
        variant: 'success',
      });
    },
    [sb, firebaseUser?.uid, bookings, providers, pushToast, refreshBookings, refreshProviders, refreshSelectedReviews]
  );

  const submitPaymentRequestReview = useCallback(
    async (paymentRequestId: string, rating: number, comment: string): Promise<boolean> => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const cleanComment = comment.trim().slice(0, 800);
      const safeRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 0)));
      if (!sb || !uid || !pr) return false;
      if (pr.clientId !== uid || pr.status !== 'released') {
        pushToast({
          title: 'Review not available',
          description: 'You can leave a review after releasing escrow funds.',
          variant: 'warning',
        });
        return false;
      }
      if (!cleanComment) {
        pushToast({
          title: 'Feedback required',
          description: 'Please add a short note about your experience before submitting.',
          variant: 'warning',
        });
        return false;
      }

      const reviewId = `rev_pr_${pr.id}`;
      const nameParts = (pr.clientName || 'Member').trim().split(/\s+/);
      const displayClientName = nameParts[1] ? `${nameParts[0]} ${nameParts[1][0]}.` : nameParts[0];
      const nowIso = new Date().toISOString();

      const { error } = await sb.from('provider_reviews').insert({
        id: reviewId,
        provider_id: pr.providerId,
        client_id: uid,
        client_name: displayClientName,
        rating: safeRating,
        comment: cleanComment,
        service_title: (pr.description || 'Cherry Companionship').slice(0, 120),
        verified_booking: true,
      });

      if (error && error.code !== '23505') {
        pushToast({
          title: 'Could not publish review',
          description: error.message,
          variant: 'warning',
        });
        return false;
      }

      setMySubmittedReviews((prev) => ({ ...prev, [reviewId]: safeRating }));

      if (pr.bookingId) {
        await sb
          .from('bookings')
          .update({ review_submitted: true, updated_at: nowIso })
          .eq('id', pr.bookingId);
      }

      if (!error) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: pr.providerOwnerUid,
          recipient_role: 'provider',
          type: 'review',
          title: 'New verified review',
          body: `${displayClientName} rated your session ${safeRating}/5 stars.`,
          read: false,
          related_conversation_id: pr.conversationId,
          related_booking_id: pr.bookingId ?? null,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }

      void refreshBookings();
      void refreshProviders();
      void refreshSelectedReviews();
      pushToast({
        title: error?.code === '23505' ? 'Review already submitted' : 'Thank you for your feedback!',
        description: `Your ${safeRating}-star review for ${pr.providerName} is now live.`,
        variant: 'success',
      });
      return true;
    },
    [sb, firebaseUser?.uid, paymentRequests, pushToast, refreshBookings, refreshProviders, refreshSelectedReviews]
  );

  // Provider Actions
  const updateProviderProfile = useCallback(
    async (patch: Partial<ProviderProfile>) => {
      if (!sb || !activeProvider) return;
      const allowed: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.displayName !== undefined) allowed.display_name = patch.displayName;
      if (patch.age !== undefined) allowed.age = patch.age;
      if (patch.headline !== undefined) allowed.headline = patch.headline;
      if (patch.shortBio !== undefined) allowed.short_bio = patch.shortBio;
      if (patch.fullBio !== undefined) allowed.full_bio = patch.fullBio;
      if (patch.neighborhood !== undefined) allowed.neighborhood = patch.neighborhood;
      if (patch.city !== undefined) allowed.city = patch.city;
      if (patch.lat !== undefined) allowed.lat = patch.lat;
      if (patch.lng !== undefined) allowed.lng = patch.lng;
      if (patch.startingPriceKes !== undefined) allowed.starting_price_kes = patch.startingPriceKes;
      if (patch.isOnline !== undefined) allowed.is_online = patch.isOnline;
      if (patch.availabilityLabel !== undefined) allowed.availability_label = patch.availabilityLabel;
      if (patch.isDiscreetPortfolio !== undefined) allowed.is_discreet_portfolio = patch.isDiscreetPortfolio;
      if (patch.responseTime !== undefined) allowed.response_time = patch.responseTime;
      if (patch.languages !== undefined) allowed.languages = patch.languages;
      if (patch.serviceAreas !== undefined) allowed.service_areas = patch.serviceAreas;
      if (patch.durations !== undefined) allowed.durations = patch.durations;
      if (patch.boundaries !== undefined) allowed.boundaries = patch.boundaries;
      if (patch.categories !== undefined) allowed.categories = patch.categories;
      if (patch.photos !== undefined) allowed.photos = patch.photos;
      if (patch.services !== undefined) {
        allowed.services = patch.services;
        if (patch.services.length > 0) {
          allowed.starting_price_kes = Math.min(...patch.services.map((s) => s.hourlyRateKes));
        }
      }
      if (patch.availability !== undefined) allowed.availability = patch.availability;
      if (patch.cancellationPolicy !== undefined) allowed.cancellation_policy = patch.cancellationPolicy;

      const wasComplete = calculateProfileCompletion(activeProvider, { payoutAccount }).isComplete;
      const mergedProvider: ProviderProfile = { ...activeProvider, ...patch };
      const nowComplete = calculateProfileCompletion(mergedProvider, { payoutAccount }).isComplete;

      const { error } = await sb.from('providers').update(allowed).eq('id', activeProvider.id);
      if (!error) {
        void refreshProviders();
        pushToast({ title: 'Companion profile saved', variant: 'success' });
        if (!wasComplete && nowComplete) {
          pushToast({
            title: 'Profile 100% complete',
            description: 'Your profile is complete and your account is eligible to be visible to clients.',
            variant: 'success',
          });
        } else if (wasComplete && !nowComplete) {
          pushToast({
            title: 'Profile visibility paused',
            description: 'Your profile is no longer 100% complete and will be hidden from clients until completed.',
            variant: 'warning',
          });
        }
      } else {
        pushToast({ title: 'Could not save profile', description: error.message, variant: 'error' });
      }
    },
    [sb, activeProvider, payoutAccount, pushToast, refreshProviders]
  );

  const toggleProviderOnline = useCallback(async () => {
    if (!activeProvider) return;
    const nextOnline = !activeProvider.isOnline;
    if (nextOnline) {
      const completion = calculateProfileCompletion(activeProvider, { payoutAccount });
      if (!completion.isComplete) {
        pushToast({
          title: '100% profile completion required',
          description: `Your profile must reach 100% completion before becoming visible to clients. Missing: ${completion.missing.slice(0, 2).join(', ')}.`,
          variant: 'warning',
        });
        navigateProviderProfileSection(completion.firstIncompleteSection);
        return;
      }
    }
    await updateProviderProfile({
      isOnline: nextOnline,
      availabilityLabel: nextOnline ? 'Available now' : 'Currently offline',
    });
  }, [activeProvider, payoutAccount, pushToast, navigateProviderProfileSection, updateProviderProfile]);

  const activateCompanionProfile = useCallback(async () => {
    if (!activeProvider) return;
    const completion = calculateProfileCompletion(activeProvider, { payoutAccount });
    if (!completion.isComplete) {
      pushToast({
        title: '100% profile completion required',
        description: `Your profile must reach 100% completion before becoming visible to clients. Missing: ${completion.missing.slice(0, 2).join(', ')}.`,
        variant: 'warning',
      });
      navigateProviderProfileSection(completion.firstIncompleteSection);
      return;
    }
    await updateProviderProfile({
      isOnline: true,
      availabilityLabel: 'Available now',
    });
    pushToast({
      title: 'Profile activated',
      description: 'Your companion account is active and visible to clients.',
      variant: 'success',
    });
  }, [activeProvider, payoutAccount, pushToast, navigateProviderProfileSection, updateProviderProfile]);

  const addProviderPhoto = useCallback(
    async (photo: Omit<ProviderPhoto, 'id'>) => {
      if (!activeProvider) return;
      const newPhoto: ProviderPhoto = { ...photo, id: generateId('ph') };
      const makePrimary = photo.isPrimary || activeProvider.photos.length === 0;
      const base = makePrimary
        ? activeProvider.photos.map((ph) => ({ ...ph, isPrimary: false }))
        : activeProvider.photos;
      const nextPhotos = [...base, { ...newPhoto, isPrimary: makePrimary }].slice(0, MAX_PROVIDER_PHOTOS);
      await updateProviderProfile({ photos: nextPhotos, isDiscreetPortfolio: false });
    },
    [activeProvider, updateProviderProfile]
  );

  const removeProviderPhoto = useCallback(
    async (photoId: string) => {
      if (!activeProvider) return;
      const filtered = activeProvider.photos.filter((ph) => ph.id !== photoId);
      if (filtered.length > 0 && !filtered.some((ph) => ph.isPrimary)) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      await updateProviderProfile({ photos: filtered });
    },
    [activeProvider, updateProviderProfile]
  );

  const setPrimaryProviderPhoto = useCallback(
    async (photoId: string) => {
      if (!activeProvider) return;
      const allPhotos = activeProvider.photos.map((ph) => ({ ...ph, isPrimary: ph.id === photoId }));
      const primaryPhoto = allPhotos.find((photo) => photo.isPrimary);
      const next = primaryPhoto
        ? [primaryPhoto, ...allPhotos.filter((photo) => !photo.isPrimary).slice(0, MAX_PROVIDER_PHOTOS - 1)]
        : allPhotos.slice(0, MAX_PROVIDER_PHOTOS);
      await updateProviderProfile({ photos: next });
    },
    [activeProvider, updateProviderProfile]
  );

  const upsertProviderService = useCallback(
    async (service: Omit<ProviderService, 'id'> & { id?: string }) => {
      if (!activeProvider) return;
      const nextServices = service.id
        ? activeProvider.services.map((s) =>
            s.id === service.id ? ({ ...service, id: service.id } as ProviderService) : s
          )
        : [...activeProvider.services, { ...service, id: generateId('srv') }];
      const cats = Array.from(new Set(nextServices.map((s) => s.category)));
      await updateProviderProfile({ services: nextServices, categories: cats });
    },
    [activeProvider, updateProviderProfile]
  );

  const removeProviderService = useCallback(
    async (serviceId: string) => {
      if (!activeProvider) return;
      const nextServices = activeProvider.services.filter((s) => s.id !== serviceId);
      const cats = Array.from(new Set(nextServices.map((s) => s.category)));
      await updateProviderProfile({ services: nextServices, categories: cats });
    },
    [activeProvider, updateProviderProfile]
  );

  const updateProviderAvailability = useCallback(
    async (availability: AvailabilityDay[]) => {
      await updateProviderProfile({ availability });
    },
    [updateProviderProfile]
  );

  // Messaging & Escrow
  const startOrOpenConversation = useCallback(
    async (providerId: string, initialPrompt?: string): Promise<string | null> => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid || !userAccount) return null;
      const provider = providers.find((p) => p.id === providerId);
      if (
        !provider ||
        (!isProviderPubliclyVisible(provider) && provider.ownerUid !== uid && !isSystemAdmin)
      ) {
        pushToast({
          title: 'Companion unavailable',
          description: 'This companion profile is not currently accepting messages.',
          variant: 'warning',
        });
        return null;
      }

      const convId = `${uid}_${providerId}`;
      let existingConv = conversations.find(
        (c) => c.id === convId || (c.clientId === uid && c.providerId === providerId)
      );
      if (!existingConv) {
        const { data: convRow } = await sb.from('conversations').select('*').eq('id', convId).maybeSingle();
        if (convRow) existingConv = mapConversationRow(convRow);
      }

      if (existingConv) {
        const currentClientPhoto = userAccount.avatarUrl?.trim();
        if (currentClientPhoto && existingConv.clientPhoto !== currentClientPhoto) {
          const { error: photoError } = await sb
            .from('conversations')
            .update({ client_photo: currentClientPhoto.slice(0, 200000) })
            .eq('id', existingConv.id);
          if (!photoError) void refreshConversations();
        }
        navigateClient('messages', { conversationId: existingConv.id });
        if (initialPrompt?.trim() && !existingConv.isBlocked) {
          const text = initialPrompt.trim().slice(0, 1200);
          const nowIso = new Date().toISOString();
          await sb.from('messages').insert({
            id: generateId('msg'),
            conversation_id: existingConv.id,
            sender_id: uid,
            sender_role: 'client',
            message_type: 'text',
            text,
            read: false,
            created_at: nowIso,
          });
          await sb
            .from('conversations')
            .update({
              last_message_text: text.slice(0, 600),
              last_message_sender_id: uid,
              unread_by_provider: existingConv.unreadByProvider + 1,
              updated_at: nowIso,
            })
            .eq('id', existingConv.id);
          void refreshConversations();
        }
        return existingConv.id;
      }

      const firstText = (
        initialPrompt?.trim() ||
        `Hello ${provider.displayName.split(' ')[0]}, I'd love to connect on Cherry.`
      ).slice(0, 1200);
      const primaryPhoto = getPrimaryPhoto(provider);
      const nowIso = new Date().toISOString();

      const payload = {
        id: convId,
        client_id: uid,
        client_name: (userAccount.displayName || 'Cherry Member').slice(0, 80),
        client_initials: (userAccount.initials || 'CH').slice(0, 4),
        client_photo: userAccount.avatarUrl?.slice(0, 200000) || null,
        provider_id: provider.id,
        provider_owner_uid: provider.ownerUid,
        provider_name: (provider.displayName || 'Companion').slice(0, 80),
        provider_photo: primaryPhoto ? primaryPhoto.slice(0, 200000) : null,
        provider_neighborhood: (provider.neighborhood || 'Nairobi').slice(0, 80),
        last_message_text: firstText.slice(0, 600),
        last_message_sender_id: uid,
        unread_by_client: 0,
        unread_by_provider: 1,
        is_blocked: false,
        created_at: nowIso,
        updated_at: nowIso,
      };

      let { error: convErr } = await sb.from('conversations').insert(payload);
      if (convErr && /client_photo/i.test(convErr.message)) {
        const { client_photo: _unused, ...legacyPayload } = payload;
        const retry = await sb.from('conversations').insert(legacyPayload);
        convErr = retry.error;
      }
      if (convErr) {
        pushToast({ title: 'Could not open chat', description: convErr.message, variant: 'warning' });
        return null;
      }

      await sb.from('messages').insert({
        id: generateId('msg'),
        conversation_id: convId,
        sender_id: uid,
        sender_role: 'client',
        message_type: 'text',
        text: firstText,
        read: false,
        created_at: nowIso,
      });

      await sb.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: uid,
        recipient_id: provider.ownerUid,
        recipient_role: 'provider',
        type: 'message',
        title: `New chat from ${userAccount.displayName}`.slice(0, 140),
        body: firstText.slice(0, 140),
        read: false,
        related_conversation_id: convId,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshConversations();
      navigateClient('messages', { conversationId: convId });
      return convId;
    },
    [sb, firebaseUser?.uid, userAccount, providers, conversations, pushToast, navigateClient, refreshConversations]
  );

  const sendMessage = useCallback(
    async (conversationId: string, text: string) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      const cleaned = text.trim().slice(0, 1200);
      if (!sb || !uid || !conv || !cleaned || conv.isBlocked) return;

      const isSenderProvider = conv.providerOwnerUid === uid && activeRole === 'provider';
      const senderRole = isSenderProvider ? 'provider' : 'client';
      const recipientId = isSenderProvider ? conv.clientId : conv.providerOwnerUid;
      const recipientRole = isSenderProvider ? 'client' : 'provider';
      const nowIso = new Date().toISOString();
      const msgId = generateId('msg');

      const optimisticMessage: Message = {
        id: msgId,
        conversationId,
        senderId: uid,
        senderRole,
        messageType: 'text',
        text: cleaned,
        timestamp: nowIso,
        read: false,
        isPending: true,
      };
      const prevConvSnapshot = conv;

      const existingCached = activeMessageCacheRef.current[conversationId] ?? [];
      activeMessageCacheRef.current[conversationId] = [...existingCached, optimisticMessage];
      setActiveMessages((prev) =>
        activeConversationId === conversationId ? [...prev, optimisticMessage] : prev
      );
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  lastMessageText: cleaned.slice(0, 600),
                  lastMessageSenderId: uid,
                  lastMessageAt: nowIso,
                }
              : c
          )
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
      );

      const { error: msgErr } = await sb.from('messages').insert({
        id: msgId,
        conversation_id: conversationId,
        sender_id: uid,
        sender_role: senderRole,
        message_type: 'text',
        text: cleaned,
        read: false,
        created_at: nowIso,
      });

      if (msgErr) {
        activeMessageCacheRef.current[conversationId] = (
          activeMessageCacheRef.current[conversationId] ?? []
        ).filter((m) => m.id !== msgId);
        setActiveMessages((prev) => prev.filter((m) => m.id !== msgId));
        setConversations((prev) =>
          prev
            .map((c) => (c.id === conversationId ? prevConvSnapshot : c))
            .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
        );
        pushToast({ title: 'Message failed', description: msgErr.message, variant: 'warning' });
        return;
      }

      activeMessageCacheRef.current[conversationId] = (
        activeMessageCacheRef.current[conversationId] ?? []
      ).map((m) => (m.id === msgId ? { ...m, isPending: false } : m));
      setActiveMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, isPending: false } : m))
      );

      await sb
        .from('conversations')
        .update({
          last_message_text: cleaned.slice(0, 600),
          last_message_sender_id: uid,
          unread_by_client: isSenderProvider ? conv.unreadByClient + 1 : conv.unreadByClient,
          unread_by_provider: isSenderProvider ? conv.unreadByProvider : conv.unreadByProvider + 1,
          client_typing: isSenderProvider ? conv.clientTyping : false,
          provider_typing: isSenderProvider ? false : conv.providerTyping,
          updated_at: nowIso,
        })
        .eq('id', conversationId);

      if (recipientId) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: recipientId,
          recipient_role: recipientRole,
          type: 'message',
          title: `New message from ${isSenderProvider ? conv.providerName : conv.clientName}`.slice(0, 140),
          body: cleaned.slice(0, 140),
          read: false,
          related_conversation_id: conversationId,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }

      void refreshActiveMessages();
      void refreshConversations();
    },
    [sb, firebaseUser?.uid, conversations, activeConversationId, activeRole, pushToast, refreshActiveMessages, refreshConversations]
  );

  const sendChatMedia = useCallback(
    async (
      conversationId: string,
      asset: MobileMediaAsset,
      mediaType: 'image' | 'video_note',
      caption?: string
    ) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((item) => item.id === conversationId);
      if (!sb || !uid || !conv || conv.isBlocked) {
        throw new Error('This conversation is unavailable.');
      }

      const isSenderProvider = conv.providerOwnerUid === uid && activeRole === 'provider';
      const senderRole = isSenderProvider ? 'provider' : 'client';
      const recipientId = isSenderProvider ? conv.clientId : conv.providerOwnerUid;
      const recipientRole = isSenderProvider ? 'client' : 'provider';
      const messageId = generateId('msg');
      const mediaId = generateId('med');
      const baseLabel = mediaType === 'image' ? 'Photo' : 'Video';
      const cleanCaption = caption?.trim().slice(0, 500) || '';
      const displayText = cleanCaption || baseLabel;
      const nowIso = new Date().toISOString();

      const { attachmentPath, contentType } = await uploadChatMediaAttachment({
        conversationId,
        senderId: uid,
        mediaId,
        asset,
        mediaType,
      });

      const { error: msgErr } = await sb.from('messages').insert({
        id: messageId,
        conversation_id: conversationId,
        sender_id: uid,
        sender_role: senderRole,
        message_type: mediaType,
        attachment_path: attachmentPath,
        attachment_content_type: contentType,
        text: displayText,
        read: false,
        created_at: nowIso,
      });
      if (msgErr) throw new Error(msgErr.message);

      await sb
        .from('conversations')
        .update({
          last_message_text: cleanCaption ? `${baseLabel}: ${cleanCaption}`.slice(0, 600) : baseLabel,
          last_message_sender_id: uid,
          unread_by_client: isSenderProvider ? conv.unreadByClient + 1 : conv.unreadByClient,
          unread_by_provider: isSenderProvider ? conv.unreadByProvider : conv.unreadByProvider + 1,
          updated_at: nowIso,
        })
        .eq('id', conversationId);

      await sb.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: uid,
        recipient_id: recipientId,
        recipient_role: recipientRole,
        type: 'message',
        title: `New message from ${isSenderProvider ? conv.providerName : conv.clientName}`,
        body: displayText.slice(0, 140),
        read: false,
        related_conversation_id: conversationId,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshActiveMessages();
      void refreshConversations();
    },
    [sb, firebaseUser?.uid, conversations, activeRole, refreshActiveMessages, refreshConversations]
  );

  const setTypingStatus = useCallback(
    async (conversationId: string, isTyping: boolean) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      if (!sb || !uid || !conv || conv.isBlocked) return;
      const isProv = conv.providerOwnerUid === uid && activeRole === 'provider';
      const field = isProv ? 'provider_typing' : 'client_typing';
      await sb.from('conversations').update({ [field]: isTyping }).eq('id', conversationId);
    },
    [sb, firebaseUser?.uid, conversations, activeRole]
  );

  const requestChatPayment = useCallback(
    async (input: {
      conversationId: string;
      amountKes: number;
      description: string;
      bookingId?: string;
    }): Promise<PaymentRequest | null> => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === input.conversationId);
      const amountKes = Math.round(Number(input.amountKes));
      const description = input.description.trim().slice(0, 300);
      if (!sb || !uid || !conv || conv.isBlocked || conv.providerOwnerUid !== uid) return null;
      if (Number.isNaN(amountKes) || amountKes < 1 || !description) return null;

      const reqId = generateId('pay');
      const platformFeeKes = Math.round(amountKes * 0.1);
      const providerPayoutKes = amountKes - platformFeeKes;
      const previewText = `Payment request: KSh ${amountKes.toLocaleString()} — ${description}`;
      const nowIso = new Date().toISOString();

      const { error } = await sb.from('payment_requests').insert({
        id: reqId,
        conversation_id: conv.id,
        booking_id: input.bookingId ?? null,
        client_id: conv.clientId,
        client_name: conv.clientName,
        provider_id: conv.providerId,
        provider_owner_uid: conv.providerOwnerUid,
        provider_name: conv.providerName,
        amount_kes: amountKes,
        platform_fee_kes: platformFeeKes,
        provider_payout_kes: providerPayoutKes,
        description,
        status: 'requested',
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (error) {
        pushToast({ title: 'Could not send request', description: error.message, variant: 'warning' });
        return null;
      }

      await sb.from('messages').insert({
        id: generateId('msg'),
        conversation_id: conv.id,
        sender_id: uid,
        sender_role: 'provider',
        message_type: 'payment_request',
        payment_request_id: reqId,
        text: previewText.slice(0, 1200),
        read: false,
        created_at: nowIso,
      });

      await sb
        .from('conversations')
        .update({
          last_message_text: previewText.slice(0, 600),
          last_message_sender_id: uid,
          unread_by_client: conv.unreadByClient + 1,
          updated_at: nowIso,
        })
        .eq('id', conv.id);

      await sb.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: uid,
        recipient_id: conv.clientId,
        recipient_role: 'client',
        type: 'payment',
        title: `${conv.providerName} requested payment`,
        body: `KSh ${amountKes.toLocaleString()} — ${description}`,
        read: false,
        related_conversation_id: conv.id,
        related_booking_id: input.bookingId ?? null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshPaymentRequests();
      void refreshActiveMessages();
      void refreshConversations();
      pushToast({ title: 'Escrow request sent', variant: 'success' });

      return {
        id: reqId,
        conversationId: conv.id,
        bookingId: input.bookingId,
        clientId: conv.clientId,
        clientName: conv.clientName,
        providerId: conv.providerId,
        providerOwnerUid: conv.providerOwnerUid,
        providerName: conv.providerName,
        amountKes,
        platformFeeKes,
        providerPayoutKes,
        description,
        status: 'requested',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    },
    [sb, firebaseUser?.uid, conversations, pushToast, refreshPaymentRequests, refreshActiveMessages, refreshConversations]
  );

  const payEscrowPaymentRequest = useCallback(
    async (_paymentRequestId: string, _paymentMethod: EscrowPaymentMethod) => {
      pushToast({
        title: 'M-Pesa verification required',
        description: 'Escrow payments can only be confirmed after server verification of your M-Pesa receipt.',
        variant: 'warning',
      });
    },
    [pushToast]
  );

  const payEscrowPaymentRequestWithStk = useCallback(
    async (paymentRequestId: string, phoneNumber: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      if (!sb || !uid || !pr || pr.clientId !== uid || pr.status !== 'requested') {
        return { success: false, transactionId: '', message: 'Invalid payment request.' };
      }

      const stkRes = await requestMobileMpesaStkPush({
        phoneNumber,
        amountKes: pr.amountKes,
        accountReference: `CHERRY-${pr.id.slice(0, 10)}`,
        transactionDesc: `Cherry Escrow Payment for ${pr.description}`,
        paymentRequestId: pr.id,
      });

      if (!stkRes.success) {
        pushToast({ title: 'M-Pesa STK Push Failed', description: stkRes.message, variant: 'warning' });
        return { success: false, transactionId: stkRes.transactionId, message: stkRes.message };
      }

      pushToast({
        title: 'Prompt sent',
        description: `Waiting for the user to confirm KSh ${pr.amountKes.toLocaleString()}.`,
        variant: 'info',
      });

      return {
        success: true,
        transactionId: stkRes.transactionId,
        message: stkRes.message,
        pending: true,
      };
    },
    [sb, firebaseUser?.uid, paymentRequests, pushToast]
  );

  const verifyMpesaStkTransaction = useCallback(
    async (transactionId: string) => {
      const res = await verifyMobileMpesaPayment(transactionId);
      if (res.status === 'completed') {
        void refreshPaymentRequests();
        void refreshBookings();
        void refreshActiveMessages();
        void refreshConversations();
      } else if (res.status === 'cancelled' || res.status === 'failed') {
        void refreshPaymentRequests();
      }
      const message =
        res.status === 'completed'
          ? 'Payment confirmed and secured in Cherry escrow.'
          : res.status === 'cancelled'
          ? res.message || 'M-Pesa payment was cancelled. No money was charged.'
          : res.status === 'failed'
          ? res.message || 'M-Pesa payment failed. No money was charged — please try again.'
          : !res.success && res.message
          ? res.message
          : 'Waiting for the user...';
      return {
        success: res.success,
        completed: res.status === 'completed',
        status: res.status,
        message,
      };
    },
    [refreshPaymentRequests, refreshBookings, refreshActiveMessages, refreshConversations]
  );

  const declinePaymentRequest = useCallback(
    async (paymentRequestId: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!sb || !uid || !pr || pr.clientId !== uid || pr.status !== 'requested') return;

      const text = `${pr.clientName} declined the KSh ${pr.amountKes.toLocaleString()} payment request.`;
      const nowIso = new Date().toISOString();
      const prevRequests = paymentRequests;
      const sysMsgId = generateId('msg');

      setPaymentRequests((prev) =>
        prev.map((p) => (p.id === pr.id ? { ...p, status: 'declined', updatedAt: nowIso } : p))
      );
      if (conv && activeConversationId === conv.id) {
        setActiveMessages((prev) => [
          ...prev,
          {
            id: sysMsgId,
            conversationId: conv.id,
            senderId: uid,
            senderRole: 'system',
            messageType: 'system',
            paymentRequestId: pr.id,
            text,
            timestamp: nowIso,
            read: false,
            isPending: true,
          },
        ]);
      }

      const { error } = await sb
        .from('payment_requests')
        .update({ status: 'declined', updated_at: nowIso })
        .eq('id', pr.id);
      if (error) {
        setPaymentRequests(prevRequests);
        setActiveMessages((prev) => prev.filter((m) => m.id !== sysMsgId));
        pushToast({ title: 'Could not decline payment request', description: error.message, variant: 'warning' });
        return;
      }

      setActiveMessages((prev) =>
        prev.map((m) => (m.id === sysMsgId ? { ...m, isPending: false } : m))
      );

      if (conv) {
        await sb.from('messages').insert({
          id: sysMsgId,
          conversation_id: conv.id,
          sender_id: uid,
          sender_role: 'system',
          message_type: 'system',
          payment_request_id: pr.id,
          text,
          read: false,
          created_at: nowIso,
        });
      }
      void refreshPaymentRequests();
      void refreshActiveMessages();
      pushToast({ title: 'Payment request declined', variant: 'info' });
    },
    [sb, firebaseUser?.uid, paymentRequests, conversations, activeConversationId, pushToast, refreshPaymentRequests, refreshActiveMessages]
  );

  const releaseEscrowPayment = useCallback(
    async (paymentRequestId: string): Promise<boolean> => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!sb || !uid || !pr || pr.status !== 'held_in_escrow') return false;
      const isAdminCaller = isSystemAdmin && adminViewActive;
      if (pr.clientId !== uid && !isAdminCaller) return false;

      const releaseActorName = isAdminCaller ? 'Trust & Safety Admin' : pr.clientName;
      const text = `${releaseActorName} released KSh ${pr.providerPayoutKes.toLocaleString()} from escrow to ${pr.providerName}.`;
      const nowIso = new Date().toISOString();
      const prevRequests = paymentRequests;
      const prevBookings = bookings;
      const sysMsgId = generateId('msg');

      setPaymentRequests((prev) =>
        prev.map((p) =>
          p.id === paymentRequestId ? { ...p, status: 'released', releasedAt: nowIso, updatedAt: nowIso } : p
        )
      );
      if (pr.bookingId) {
        setBookings((prev) =>
          prev.map((b) => (b.id === pr.bookingId ? { ...b, escrowStatus: 'released' } : b))
        );
      }
      if (conv && activeConversationId === conv.id) {
        setActiveMessages((prev) => [
          ...prev,
          {
            id: sysMsgId,
            conversationId: conv.id,
            senderId: uid,
            senderRole: 'system',
            messageType: 'system',
            paymentRequestId: pr.id,
            text,
            timestamp: nowIso,
            read: false,
            isPending: true,
          },
        ]);
      }

      const { error } = await sb
        .from('payment_requests')
        .update({ status: 'released', released_at: nowIso, updated_at: nowIso })
        .eq('id', pr.id);
      if (error) {
        setPaymentRequests(prevRequests);
        setBookings(prevBookings);
        setActiveMessages((prev) => prev.filter((m) => m.id !== sysMsgId));
        pushToast({ title: 'Could not release escrow', description: error.message, variant: 'warning' });
        return false;
      }

      setActiveMessages((prev) =>
        prev.map((m) => (m.id === sysMsgId ? { ...m, isPending: false } : m))
      );

      if (pr.bookingId && bookings.some((b) => b.id === pr.bookingId)) {
        await sb
          .from('bookings')
          .update({ escrow_status: 'released', updated_at: nowIso })
          .eq('id', pr.bookingId);
      }
      if (conv) {
        await sb.from('messages').insert({
          id: sysMsgId,
          conversation_id: conv.id,
          sender_id: uid,
          sender_role: 'system',
          message_type: 'system',
          payment_request_id: pr.id,
          text,
          read: false,
          created_at: nowIso,
        });
      }
      void refreshPaymentRequests();
      void refreshBookings();
      void refreshActiveMessages();
      pushToast({ title: 'Escrow funds released', variant: 'success' });
      return true;
    },
    [sb, firebaseUser?.uid, paymentRequests, conversations, activeConversationId, bookings, isSystemAdmin, adminViewActive, pushToast, refreshPaymentRequests, refreshBookings, refreshActiveMessages]
  );

  const saveProviderPayoutAccount = useCallback(
    async (mpesaPhone: string, accountName: string) => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid || activeRole !== 'provider' || !activeProvider) return;
      const nowIso = new Date().toISOString();
      const payload = {
        id: payoutAccount?.id || generateId('po_acc'),
        provider_id: activeProvider.id,
        user_id: uid,
        mpesa_phone: mpesaPhone.trim(),
        account_name: accountName.trim() || activeProvider.displayName,
        verified: true,
        updated_at: nowIso,
      };

      const wasComplete = calculateProfileCompletion(activeProvider, { payoutAccount }).isComplete;
      const simPayout: ProviderPayoutAccount = {
        id: payload.id,
        providerId: activeProvider.id,
        userId: uid,
        mpesaPhone: payload.mpesa_phone,
        accountName: payload.account_name,
        verified: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const nowComplete = calculateProfileCompletion(activeProvider, { payoutAccount: simPayout }).isComplete;

      const { error } = await sb.from('provider_payout_accounts').upsert(payload);
      if (error) {
        pushToast({ title: 'Could not save payout number', description: error.message, variant: 'error' });
        return;
      }
      await refreshPayoutAccount();
      void refreshProviders();
      pushToast({ title: 'Payout M-Pesa number saved', variant: 'success' });
      if (!wasComplete && nowComplete) {
        pushToast({
          title: 'Profile 100% complete',
          description: 'Your profile is complete and your account is eligible to be visible to clients.',
          variant: 'success',
        });
      }
    },
    [sb, firebaseUser?.uid, activeRole, activeProvider, payoutAccount, pushToast, refreshPayoutAccount, refreshProviders]
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      const cooldownUntil = markingReadCooldownRef.current[conversationId] ?? 0;
      if (!sb || !uid || !conv || markingReadRef.current[conversationId] || Date.now() < cooldownUntil) return;

      const isProvSide = conv.providerOwnerUid === uid && activeRole === 'provider';
      const needsConvReset = isProvSide ? conv.unreadByProvider > 0 : conv.unreadByClient > 0;
      const unreadIncoming = activeMessages.filter(
        (m) => m.conversationId === conversationId && m.senderId !== uid && m.senderRole !== 'system' && !m.read
      );
      if (!needsConvReset && unreadIncoming.length === 0) return;

      markingReadRef.current[conversationId] = true;
      try {
        if (needsConvReset) {
          await sb
            .from('conversations')
            .update({
              unread_by_client: isProvSide ? conv.unreadByClient : 0,
              unread_by_provider: isProvSide ? 0 : conv.unreadByProvider,
              updated_at: new Date().toISOString(),
            })
            .eq('id', conversationId);
        }
        if (unreadIncoming.length > 0) {
          await sb.from('messages').update({ read: true }).in('id', unreadIncoming.slice(0, 100).map((m) => m.id));
        }
      } catch {
        markingReadCooldownRef.current[conversationId] = Date.now() + 15_000;
      } finally {
        markingReadRef.current[conversationId] = false;
      }
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeMessages]
  );

  const toggleBlockConversation = useCallback(
    async (conversationId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!sb || !conv) return;
      const actingRole = activeRole === 'provider' ? 'provider' : 'client';
      const canUnblock = conv.isBlocked && conv.blockedBy === actingRole;
      if (conv.isBlocked && !canUnblock) {
        pushToast({ title: 'Blocked by the other user', variant: 'warning' });
        return;
      }
      const nextBlocked = !canUnblock;
      const { error } = await sb
        .from('conversations')
        .update({
          is_blocked: nextBlocked,
          blocked_by: nextBlocked ? actingRole : null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', conversationId);
      if (!error) {
        void refreshConversations();
        pushToast({
          title: nextBlocked ? 'Conversation blocked' : 'Conversation unblocked',
          variant: nextBlocked ? 'warning' : 'info',
        });
      }
    },
    [sb, conversations, activeRole, pushToast, refreshConversations]
  );

  const clearConversation = useCallback(
    async (conversationId: string): Promise<{ ok: boolean; error?: string }> => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid) return { ok: false, error: 'Please sign in to manage your chats.' };
      const conv = conversations.find((c) => c.id === conversationId);
      const isClient = conv ? conv.clientId === uid : activeRole !== 'provider';
      const nowIso = new Date().toISOString();
      const { error } = await sb.rpc('clear_conversation_messages', {
        p_conversation_id: conversationId,
      });
      if (error) {
        const msg =
          error.code === 'PGRST202' || error.code === '42883'
            ? 'Chat clearing is not enabled in the database yet. Please run the latest Supabase migration.'
            : error.message || 'Could not clear this chat. Please try again.';
        pushToast({ title: 'Could not clear chat', description: msg, variant: 'error' });
        return { ok: false, error: msg };
      }
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return isClient
            ? { ...c, clearedByClientAt: nowIso, unreadByClient: 0 }
            : { ...c, clearedByProviderAt: nowIso, unreadByProvider: 0 };
        })
      );
      activeMessageCacheRef.current[conversationId] = [];
      if (activeConversationId === conversationId) {
        setActiveMessages([]);
      }
      pushToast({ title: 'Chat cleared', description: 'Messages removed from your view.', variant: 'info' });
      return { ok: true };
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeConversationId, pushToast]
  );

  const deleteConversation = useCallback(
    async (conversationId: string): Promise<{ ok: boolean; error?: string }> => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid) return { ok: false, error: 'Please sign in to manage your chats.' };
      const conv = conversations.find((c) => c.id === conversationId);
      const isClient = conv ? conv.clientId === uid : activeRole !== 'provider';
      const nowIso = new Date().toISOString();
      const { error } = await sb.rpc('delete_conversation_for_me', {
        p_conversation_id: conversationId,
      });
      if (error) {
        const msg =
          error.code === 'PGRST202' || error.code === '42883'
            ? 'Chat deletion is not enabled in the database yet. Please run the latest Supabase migration.'
            : error.message || 'Could not delete this chat. Please try again.';
        pushToast({ title: 'Could not delete chat', description: msg, variant: 'error' });
        return { ok: false, error: msg };
      }
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return isClient
            ? { ...c, clearedByClientAt: nowIso, hiddenByClientAt: nowIso, unreadByClient: 0 }
            : { ...c, clearedByProviderAt: nowIso, hiddenByProviderAt: nowIso, unreadByProvider: 0 };
        })
      );
      delete activeMessageCacheRef.current[conversationId];
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setActiveMessages([]);
        setMobileChatOpen(false);
      }
      pushToast({ title: 'Chat deleted', description: 'Conversation removed from your list.', variant: 'info' });
      return { ok: true };
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeConversationId, pushToast]
  );

  const unblockAccount = useCallback(
    async (targetId: string) => {
      if (!firebaseUser?.uid || !userAccount) return;
      await updateClientProfile({
        blockedIds: userAccount.blockedIds.filter((id) => id !== targetId),
      });
    },
    [firebaseUser?.uid, userAccount, updateClientProfile]
  );

  // Call Invites with 45s missed-call logging
  const clearOutgoingTimeout = useCallback(() => {
    if (outgoingCallTimeoutRef.current) {
      clearTimeout(outgoingCallTimeoutRef.current);
      outgoingCallTimeoutRef.current = null;
    }
  }, []);

  const startCallInvite = useCallback(
    async (conversationId: string, mode: 'audio' | 'video') => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      if (!sb || !uid || !conv || !userAccount) return;
      const isProvSide = conv.providerOwnerUid === uid && (conv.clientId !== uid || activeRole === 'provider');
      const calleeId = isProvSide ? conv.clientId : conv.providerOwnerUid;
      const calleeName = isProvSide ? conv.clientName : conv.providerName;
      const callId = generateId('call');
      const nowIso = new Date().toISOString();
      let peer: NativeRTCPeerConnection | null = null;
      try {
        const rtc = getNativeWebRTC();
        const permissionsGranted = await requestCallMediaPermissions(mode);
        if (!permissionsGranted) {
          pushToast({
            title: 'Call permissions needed',
            description: mode === 'video'
              ? 'Allow microphone and camera access in Settings to place a video call.'
              : 'Allow microphone access in Settings to place a voice call.',
            variant: 'warning',
          });
          return;
        }
        peer = createNativePeer(callId, conversationId, 'caller');
        const stream = await rtc.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video' ? { facingMode: 'user' } : false,
        });
        nativeLocalStreamRef.current = stream;
        setLocalCallStream(stream);
        stream.getTracks().forEach((track) => peer?.addTrack(track, stream));
        const offer = await peer.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: mode === 'video',
        });
        await peer.setLocalDescription(offer);
        const { error } = await sb.from('calls').insert({
          id: callId,
          conversation_id: conversationId,
          caller_id: uid,
          caller_name: userAccount.displayName,
          callee_id: calleeId,
          callee_name: calleeName,
          mode,
          offer: { type: 'offer', sdp: peer.localDescription?.sdp || offer.sdp || '' },
          status: 'ringing',
          created_at: nowIso,
          updated_at: nowIso,
        });
        if (error) throw error;
        await flushNativeIce();
        const invite: CallInvite = {
          id: callId,
          conversationId,
          callerId: uid,
          callerName: userAccount.displayName,
          calleeId,
          calleeName,
          mode,
          status: 'ringing',
          createdAt: nowIso,
        };
        setActiveCall(invite);
        watchNativeCall(invite, 'caller', peer);
      } catch (error) {
        disposeNativeCall();
        pushToast({
          title: 'Call failed',
          description: error instanceof Error ? error.message : 'Allow microphone/camera access and try again.',
          variant: 'error',
        });
        return;
      }

      clearOutgoingTimeout();
      outgoingCallTimeoutRef.current = setTimeout(() => {
        void (async () => {
          const { data } = await sb.from('calls').select('status').eq('id', callId).maybeSingle();
          if (data?.status === 'ringing') {
            await sb.from('calls').update({ status: 'ended', updated_at: new Date().toISOString() }).eq('id', callId);
            disposeNativeCall();
            setActiveCall(null);
            await recordMissedCallInChat({
              conversationId,
              callId,
              mode,
              senderUid: uid,
              callerName: userAccount.displayName,
            });
            void refreshActiveMessages();
            void refreshConversations();
          }
        })();
      }, 45_000);
    },
    [sb, firebaseUser?.uid, conversations, userAccount, activeRole, pushToast, clearOutgoingTimeout, refreshActiveMessages, refreshConversations, createNativePeer, flushNativeIce, watchNativeCall, disposeNativeCall]
  );

  const acceptIncomingCall = useCallback(async () => {
    if (!sb || !incomingCall || !firebaseUser?.uid || callAcceptLockRef.current) return;
    if (activeCallNotifIdRef.current) {
      const notifId = activeCallNotifIdRef.current;
      activeCallNotifIdRef.current = null;
      void Notifications.dismissNotificationAsync(notifId).catch(() => {});
    }
    callAcceptLockRef.current = true;
    clearOutgoingTimeout();
    try {
      const { data, error: fetchError } = await sb
        .from('calls')
        .select('offer, status')
        .eq('id', incomingCall.id)
        .maybeSingle();
      if (fetchError) throw fetchError;
      if (!data?.offer || data.status !== 'ringing' || !data.offer.sdp) {
        throw new Error('This call has ended or does not contain a valid media offer.');
      }
      const permissionsGranted = await requestCallMediaPermissions(incomingCall.mode);
      if (!permissionsGranted) {
        pushToast({
          title: 'Call permissions needed',
          description: incomingCall.mode === 'video'
            ? 'Allow microphone and camera access in Settings to answer this video call.'
            : 'Allow microphone access in Settings to answer this voice call.',
          variant: 'warning',
        });
        callAcceptLockRef.current = false;
        return;
      }
      const peer = createNativePeer(incomingCall.id, incomingCall.conversationId, 'callee');
      const rtc = getNativeWebRTC();
      const stream = await rtc.mediaDevices.getUserMedia({
        audio: true,
        video: incomingCall.mode === 'video' ? { facingMode: 'user' } : false,
      });
      nativeLocalStreamRef.current = stream;
      setLocalCallStream(stream);
      stream.getTracks().forEach((track) => peer.addTrack(track, stream));
      await peer.setRemoteDescription(
        new rtc.RTCSessionDescription({
          type: 'offer',
          sdp: String(data.offer.sdp),
        })
      );
      await flushPendingRemoteIce(peer);
      listenNativeCandidates(incomingCall.id, 'caller', peer);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      const { error: answerError } = await sb
        .from('calls')
        .update({
          answer: { type: 'answer', sdp: peer.localDescription?.sdp || answer.sdp || '' },
          status: 'connected',
          updated_at: new Date().toISOString(),
        })
        .eq('id', incomingCall.id);
      if (answerError) throw answerError;
      await flushNativeIce();
      const connectedCall = { ...incomingCall, status: 'connected' as const };
      setActiveCall(connectedCall);
      setIncomingCall(null);
      watchNativeCall(connectedCall, 'callee', peer);
    } catch (error) {
      disposeNativeCall();
      pushToast({
        title: 'Could not join call',
        description: error instanceof Error ? error.message : 'Allow microphone/camera access and try again.',
        variant: 'error',
      });
    } finally {
      callAcceptLockRef.current = false;
    }
  }, [sb, incomingCall, firebaseUser?.uid, clearOutgoingTimeout, createNativePeer, flushPendingRemoteIce, listenNativeCandidates, flushNativeIce, watchNativeCall, disposeNativeCall, pushToast]);

  const declineIncomingCall = useCallback(async () => {
    if (!sb || !incomingCall || !firebaseUser?.uid) return;
    if (activeCallNotifIdRef.current) {
      const notifId = activeCallNotifIdRef.current;
      activeCallNotifIdRef.current = null;
      void Notifications.dismissNotificationAsync(notifId).catch(() => {});
    }
    const declined = incomingCall;
    await sb
      .from('calls')
      .update({ status: 'rejected', updated_at: new Date().toISOString() })
      .eq('id', declined.id);
    setIncomingCall(null);
    await recordMissedCallInChat({
      conversationId: declined.conversationId,
      callId: declined.id,
      mode: declined.mode,
      senderUid: firebaseUser.uid,
      callerName: declined.callerName,
      isDeclinedByCallee: true,
    });
    void refreshActiveMessages();
    void refreshConversations();
  }, [sb, incomingCall, firebaseUser?.uid, refreshActiveMessages, refreshConversations]);

  const endActiveCall = useCallback(async () => {
    if (!sb || !activeCall || !firebaseUser?.uid) return;
    clearOutgoingTimeout();
    const ended = activeCall;
    const { error } = await sb
      .from('calls')
      .update({ status: 'ended', updated_at: new Date().toISOString() })
      .eq('id', ended.id);
    if (error) pushToast({ title: 'Call issue', description: error.message, variant: 'warning' });
    disposeNativeCall();
    setActiveCall(null);
    if (ended.callerId === firebaseUser.uid && ended.status === 'ringing') {
      await recordMissedCallInChat({
        conversationId: ended.conversationId,
        callId: ended.id,
        mode: ended.mode,
        senderUid: firebaseUser.uid,
        callerName: ended.callerName,
      });
      void refreshActiveMessages();
      void refreshConversations();
    }
  }, [sb, activeCall, firebaseUser?.uid, clearOutgoingTimeout, refreshActiveMessages, refreshConversations, disposeNativeCall, pushToast]);

  const upgradeActiveCallToVideo = useCallback(async () => {
    if (!sb || !activeCall || !firebaseUser?.uid || !nativePeerRef.current || !nativeLocalStreamRef.current) return;
    try {
      if (!(await requestCameraPermission())) {
        pushToast({
          title: 'Camera permission needed',
          description: 'Allow camera access in Settings to turn on video.',
          variant: 'warning',
        });
        return;
      }
      const peer = nativePeerRef.current;
      const stream = nativeLocalStreamRef.current;
      let videoTrack = stream.getVideoTracks()[0];
      const rtc = getNativeWebRTC();
      if (!videoTrack) {
        const cameraStream = await rtc.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        videoTrack = cameraStream.getVideoTracks()[0];
        if (!videoTrack) throw new Error('No camera is available.');
        stream.addTrack(videoTrack);
        const existingTransceiver = peer
          .getTransceivers?.()
          .find((t) => t.receiver?.track?.kind === 'video' && !t.sender?.track);
        if (existingTransceiver?.sender?.replaceTrack) {
          await existingTransceiver.sender.replaceTrack(videoTrack);
        } else {
          peer.addTrack(videoTrack, stream);
        }
        setLocalCallStream(new rtc.MediaStream(stream.getTracks()));
      }
      videoTrack.enabled = true;
      const offer = await peer.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await peer.setLocalDescription(offer);
      const { error } = await sb
        .from('calls')
        .update({
          mode: 'video',
          re_offer: { type: 'offer', sdp: peer.localDescription?.sdp || offer.sdp || '', by: firebaseUser.uid },
          re_answer: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeCall.id);
      if (error) throw error;
      setActiveCall((prev) => (prev ? { ...prev, mode: 'video' } : null));
    } catch (error) {
      pushToast({
        title: 'Could not enable video',
        description: error instanceof Error ? error.message : String(error),
        variant: 'error',
      });
    }
  }, [sb, activeCall, firebaseUser?.uid, pushToast]);

  useEffect(() => () => clearOutgoingTimeout(), [clearOutgoingTimeout]);

  // Notifications
  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!sb) return;
      await sb
        .from('notifications')
        .update({ read: true, updated_at: new Date().toISOString() })
        .eq('id', notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );
    },
    [sb]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!sb) return;
    const unread = notifications.filter((n) => !n.read && n.type !== 'message');
    if (!unread.length) return;
    const { error } = await sb
      .from('notifications')
      .update({ read: true, updated_at: new Date().toISOString() })
      .in('id', unread.slice(0, 40).map((n) => n.id));
    if (!error) {
      const markedIds = new Set(unread.slice(0, 40).map((n) => n.id));
      setNotifications((prev) =>
        prev.map((n) => (markedIds.has(n.id) ? { ...n, read: true } : n))
      );
      pushToast({ title: 'All notifications marked read', variant: 'info' });
    }
  }, [sb, notifications, pushToast]);

  // Safety & Admin
  const submitSafetyReport = useCallback(
    async (input: {
      targetType: SafetyReport['targetType'];
      targetId: string;
      targetName: string;
      reason: string;
      details?: string;
    }): Promise<{ ok: boolean; error?: string; duplicate?: boolean }> => {
      const uid = firebaseUser?.uid;
      if (!sb || !uid || !userAccount) {
        return { ok: false, error: 'Please sign in before submitting a report.' };
      }
      const trimmedReason = input.reason.trim().slice(0, 160);
      const trimmedDetails = (input.details ?? '').trim().slice(0, 1000);
      if (!trimmedReason) {
        return { ok: false, error: 'Please select a reason for this report.' };
      }
      if (input.targetId === uid) {
        return { ok: false, error: 'You cannot report your own account.' };
      }

      const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: existingRows } = await sb
        .from('reports')
        .select('id')
        .eq('reporter_id', uid)
        .eq('target_id', input.targetId)
        .eq('reason', trimmedReason)
        .in('status', ['open', 'reviewing'])
        .gte('created_at', dayAgoIso)
        .limit(1);

      if (existingRows && existingRows.length > 0) {
        const msg = 'You already have an active report for this account with the same reason. Our moderation team is reviewing it.';
        pushToast({ title: 'Report already submitted', description: msg, variant: 'warning' });
        return { ok: false, error: msg, duplicate: true };
      }

      const nowIso = new Date().toISOString();
      const { error } = await sb.from('reports').insert({
        id: generateId('rpt'),
        reporter_id: uid,
        reporter_role: activeRole === 'provider' ? 'provider' : 'client',
        reporter_name: userAccount.displayName,
        target_type: input.targetType,
        target_id: input.targetId,
        target_name: input.targetName.slice(0, 120),
        reason: trimmedReason,
        details: trimmedDetails,
        status: 'open',
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (error) {
        const msg =
          error.code === '42501'
            ? 'You do not have permission to submit this report. Please sign out and back in.'
            : error.message || 'Could not submit your report. Please try again.';
        pushToast({ title: 'Report submission failed', description: msg, variant: 'error' });
        return { ok: false, error: msg };
      }
      void refreshReports();
      pushToast({
        title: 'Report submitted',
        description: 'Our Trust & Safety team has received your confidential report.',
        variant: 'success',
      });
      return { ok: true };
    },
    [sb, firebaseUser?.uid, userAccount, activeRole, pushToast, refreshReports]
  );

  const adminSetProviderVerification = useCallback(
    async (providerId: string, status: VerificationStatus) => {
      const uid = firebaseUser?.uid;
      const prov = providers.find((p) => p.id === providerId);
      if (!sb || !prov || !isSystemAdmin || !adminViewActive) return;

      const nowIso = new Date().toISOString();
      let errorMsg: string | null = null;
      const rpcRes = await sb.rpc('admin_set_provider_verification', {
        target_provider_id: providerId,
        next_status: status,
      });
      if (rpcRes.error) {
        const directRes = await sb
          .from('providers')
          .update({ verification_status: status, updated_at: nowIso })
          .eq('id', providerId);
        if (directRes.error) errorMsg = directRes.error.message;
      }

      if (errorMsg) {
        pushToast({ title: 'Verification update failed', description: errorMsg, variant: 'error' });
        return;
      }
      setProviders((prev) => prev.map((p) => (p.id === providerId ? { ...p, verificationStatus: status } : p)));
      pushToast({ title: `Verification set to ${status}`, variant: 'success' });

      if (uid && prov.ownerUid && prov.ownerUid !== uid) {
        await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: prov.ownerUid,
          recipient_role: 'provider',
          type: 'verification',
          title: `Verification status: ${status}`,
          body:
            status === 'verified'
              ? 'Your Cherry companion profile now carries a verified badge.'
              : `Your verification review was updated to ${status}.`,
          read: false,
          created_at: nowIso,
          updated_at: nowIso,
        });
      }
    },
    [sb, firebaseUser?.uid, providers, isSystemAdmin, adminViewActive, pushToast]
  );

  const adminToggleProviderFeatured = useCallback(
    async (providerId: string) => {
      const prov = providers.find((p) => p.id === providerId);
      if (!sb || !prov) return;
      const nextFeatured = !prov.isFeatured;
      setProviders((prev) =>
        prev.map((p) => (p.id === providerId ? { ...p, isFeatured: nextFeatured } : p))
      );
      await sb
        .from('providers')
        .update({ is_featured: nextFeatured, updated_at: new Date().toISOString() })
        .eq('id', providerId);
      pushToast({
        title: nextFeatured ? 'Companion featured' : 'Removed from featured',
        variant: 'info',
      });
    },
    [sb, providers, pushToast]
  );

  const adminSetAccountStatus = useCallback(
    async (type: 'client' | 'provider', id: string, status: AccountStatus) => {
      if (!sb) return;
      const table = type === 'provider' ? 'providers' : 'users';
      const { error } = await sb
        .from(table)
        .update({ account_status: status, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) {
        pushToast({ title: 'Update failed', description: error.message, variant: 'error' });
        return;
      }
      if (type === 'provider') {
        await sb.from('users').update({ account_status: status, updated_at: new Date().toISOString() }).eq('id', id);
        setProviders((prev) => prev.map((p) => (p.id === id ? { ...p, accountStatus: status } : p)));
      }
      setAllUsers((prev) => prev.map((u) => (u.id === id ? { ...u, accountStatus: status } : u)));
      pushToast({ title: `Account ${status}`, variant: status === 'suspended' ? 'warning' : 'success' });
    },
    [sb, pushToast]
  );

  const adminListAccounts = useCallback(async (): Promise<AdminAccount[]> => {
    if (!sb || !isSystemAdmin || !adminViewActive) return [];
    const { data, error } = await sb.from('admins').select('user_id, email, role').order('email');
    if (error) return [];
    return (data || []).map((row) => ({
      userId: String(row.user_id),
      email: String(row.email),
      role: String(row.role || 'admin'),
    }));
  }, [sb, isSystemAdmin, adminViewActive]);

  const adminAddUserAsAdmin = useCallback(
    async (email: string): Promise<boolean> => {
      if (!sb || !isSystemAdmin || !adminViewActive) return false;
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) return false;
      const { data: userRow, error: userErr } = await sb
        .from('users')
        .select('id, email')
        .ilike('email', normalizedEmail)
        .maybeSingle();
      if (userErr || !userRow) {
        pushToast({
          title: 'Account not found',
          description: 'They need to sign in and complete Cherry onboarding first.',
          variant: 'error',
        });
        return false;
      }
      const { error } = await sb.from('admins').upsert(
        {
          user_id: userRow.id,
          email: normalizedEmail,
          role: 'admin',
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) {
        pushToast({ title: 'Could not add administrator', description: error.message, variant: 'error' });
        return false;
      }
      pushToast({ title: 'Administrator added', description: `${normalizedEmail} elevated.`, variant: 'success' });
      return true;
    },
    [sb, isSystemAdmin, adminViewActive, pushToast]
  );

  const adminUpdateReport = useCallback(
    async (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => {
      if (!sb) return;
      const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
      if (resolutionNote) patch.resolution_note = resolutionNote.slice(0, 500);
      const { error } = await sb.from('reports').update(patch).eq('id', reportId);
      if (!error) {
        void refreshReports();
        pushToast({ title: `Report marked ${status}`, variant: 'success' });
      }
    },
    [sb, pushToast, refreshReports]
  );

  const adminDeleteReport = useCallback(
    async (reportId: string) => {
      if (!sb) return;
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      await sb.from('reports').delete().eq('id', reportId);
      pushToast({ title: 'Report removed', variant: 'info' });
    },
    [sb, pushToast]
  );

  const inspectConversationMessages = useCallback(
    async (conversationId: string) => {
      if (!sb || !isSystemAdmin || !adminViewActive) {
        return { participants: '', messages: [] };
      }
      const [{ data: convData }, { data: msgData }] = await Promise.all([
        sb
          .from('conversations')
          .select('client_name, provider_name')
          .eq('id', conversationId)
          .maybeSingle(),
        sb
          .from('messages')
          .select('id, sender_role, text, created_at')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true })
          .limit(60),
      ]);
      const clientName = String(convData?.client_name || 'Client');
      const providerName = String(convData?.provider_name || 'Companion');
      return {
        participants: `${clientName} ↔ ${providerName}`,
        messages: (msgData || []).map((m) => ({
          id: String(m.id),
          senderLabel: m.sender_role === 'provider' ? providerName : m.sender_role === 'system' ? 'System' : clientName,
          senderRole: String(m.sender_role || 'client'),
          text: String(m.text || ''),
          timestamp: String(m.created_at || ''),
        })),
      };
    },
    [sb, isSystemAdmin, adminViewActive]
  );

  const submitSuspensionAppeal = useCallback(
    async (message: string, contactInfo = '') => {
      const uid = firebaseUser?.uid;
      const trimmedMessage = message.trim().slice(0, 3000);
      if (!sb || !uid || !userAccount) {
        return { ok: false, error: 'Account details are loading.' };
      }
      if (trimmedMessage.length < 20) {
        return { ok: false, error: 'Please write at least 20 characters.' };
      }
      const { error } = await sb.from('suspension_appeals').insert({
        user_id: uid,
        display_name: userAccount.displayName,
        email: userAccount.email || firebaseUser.email || '',
        contact_info: contactInfo.trim().slice(0, 200),
        role: userAccount.role,
        message: trimmedMessage,
      });
      if (error) {
        const msg =
          error.code === '23505'
            ? 'An appeal has already been submitted for this account.'
            : error.message;
        return { ok: false, error: msg };
      }
      await refreshSuspensionAppeals();
      return { ok: true };
    },
    [sb, firebaseUser?.uid, firebaseUser?.email, userAccount, refreshSuspensionAppeals]
  );

  const adminUpdateSuspensionAppeal = useCallback(
    async (appealId: string, status: SuspensionAppealStatus, adminResponse: string) => {
      if (!sb || !isSystemAdmin || !adminViewActive) return;
      const { error } = await sb
        .from('suspension_appeals')
        .update({
          status,
          admin_response: adminResponse.trim().slice(0, 2000),
          updated_at: new Date().toISOString(),
        })
        .eq('id', appealId);
      if (error) {
        pushToast({ title: 'Appeal update failed', description: error.message, variant: 'error' });
        return;
      }
      await refreshSuspensionAppeals();
      pushToast({ title: 'Appeal review saved', variant: 'success' });
    },
    [sb, isSystemAdmin, adminViewActive, refreshSuspensionAppeals, pushToast]
  );

  const value: CherryContextValue = {
    authReady,
    supabaseConfigured: isSupabaseConfigured,
    firebaseUser,
    needsOnboarding,
    onboardingSaving,
    isSystemAdmin,
    activeRole,
    userAccount,
    activeProvider,
    currency,
    setCurrency,
    toggleCurrency,
    providers,
    providersLoaded,
    allUsers,
    bookings,
    bookingsLoaded,
    conversations: visibleConversations,
    conversationsLoaded,
    activeMessages: visibleActiveMessages,
    activeMessagesLoaded,
    chatLastSeenMap,
    paymentRequests,
    payoutAccount,
    notifications,
    swipes,
    reports,
    suspensionAppeals,
    providerReviews,
    mySubmittedReviews,
    refreshAllFeeds,
    saveProviderPayoutAccount,
    incomingCall,
    activeCall,
    localCallStream,
    remoteCallStream,
    toggleCallMute,
    toggleCallCamera,
    selectedLocation,
    setSelectedLocation,
    userCoords,
    locationLabel,
    requestUserLocation,
    getProviderDistanceKm,
    clientRoute,
    providerRoute,
    adminRoute,
    selectedProviderId,
    activeConversationId,
    mobileChatOpen,
    exploreSearchQuery,
    exploreCategoryFilter,
    bookingModalProviderId,
    reportTarget,
    emergencyModalOpen,
    legalModalTab,
    googleOAuthSheetUrl,
    googleOAuthRedirectUri,
    googleOAuthInitializing,
    liveNotificationBanner,
    dismissLiveNotificationBanner,
    toasts,
    unreadClientMessages,
    unreadProviderMessages,
    unreadClientNotifications,
    unreadProviderNotifications,
    pendingProviderRequestsCount,
    pendingAdminVerificationsCount,
    openAdminReportsCount,
    navigateClient,
    navigateProvider,
    navigateAdmin,
    openConversation,
    closeMobileChat,
    goBack,
    setExploreSearchQuery,
    setExploreCategoryFilter,
    setActiveConversationId,
    openBookingModal,
    closeBookingModal,
    openReportModal,
    closeReportModal,
    setEmergencyModalOpen,
    openLegalModal,
    closeLegalModal,
    pushToast,
    dismissToast,
    signOutConfirmOpen,
    requestSignOut,
    cancelSignOut,
    confirmSignOut,
    providerEditorFocusSection,
    setProviderEditorFocusSection,
    navigateProviderProfileSection,
    activateCompanionProfile,
    openGoogleOAuthSheet,
    closeGoogleOAuthSheet,
    completeOAuthCallbackUrl,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    completeOnboarding,
    setAdminMode,
    logout,
    toggleSaveProvider,
    viewProviderProfile,
    recordSwipe,
    updateClientProfile,
    submitBookingRequest,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
    submitPaymentRequestReview,
    toggleProviderOnline,
    updateProviderProfile,
    addProviderPhoto,
    removeProviderPhoto,
    setPrimaryProviderPhoto,
    upsertProviderService,
    removeProviderService,
    updateProviderAvailability,
    acceptBookingRequest,
    rejectBookingRequest,
    updateBookingStatus,
    startOrOpenConversation,
    sendMessage,
    sendChatMedia,
    setTypingStatus,
    requestChatPayment,
    payEscrowPaymentRequest,
    payEscrowPaymentRequestWithStk,
    verifyMpesaStkTransaction,
    declinePaymentRequest,
    releaseEscrowPayment,
    markConversationRead,
    clearConversation,
    deleteConversation,
    toggleBlockConversation,
    unblockAccount,
    startCallInvite,
    acceptIncomingCall,
    declineIncomingCall,
    endActiveCall,
    upgradeActiveCallToVideo,
    markNotificationRead,
    markAllNotificationsRead,
    submitSafetyReport,
    adminSetProviderVerification,
    adminToggleProviderFeatured,
    adminSetAccountStatus,
    adminListAccounts,
    adminAddUserAsAdmin,
    adminUpdateReport,
    adminDeleteReport,
    inspectConversationMessages,
    submitSuspensionAppeal,
    adminUpdateSuspensionAppeal,
  };

  return <CherryContext.Provider value={value}>{children}</CherryContext.Provider>;
}
