import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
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
} from '../types';
import { supabase, CHERRY_AUTH_CHANNEL, type CherryOAuthMessage } from '../lib/supabase';
import { uploadChatMediaAttachment } from '../lib/chatMedia';
import {
  getKenyaCityLabel,
  NAIROBI_CENTER,
  NAIROBI_HUB_COORDS,
} from '../services/marketplaceData';
import {
  requestMpesaStkPush,
  verifyMpesaPayment,
  requestProviderPayout,
} from '../services/paymentService';
import {
  PaymentTransaction,
  PaymentDispute,
  ProviderPayoutAccount,
} from '../types';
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
import {
  CherryAuthUser,
  CherryContext,
  CherryContextValue,
  CreateBookingInput,
  ReportTarget,
} from './cherryContextDef';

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

const AUDIT_ENTITY_TYPES: AdminAuditLog['entityType'][] = [
  'report',
  'provider',
  'user',
  'booking',
  'appeal',
  'admin',
];

function mapAdminAuditLogRow(row: Record<string, any>): AdminAuditLog {
  const rawEntityType = String(row.entity_type || 'admin');
  const entityType: AdminAuditLog['entityType'] = AUDIT_ENTITY_TYPES.includes(
    rawEntityType as AdminAuditLog['entityType']
  )
    ? (rawEntityType as AdminAuditLog['entityType'])
    : 'admin';
  return {
    id: String(row.id || ''),
    adminId: String(row.admin_id || ''),
    adminName: String(row.admin_name || row.admin_email || 'Admin'),
    action: String(row.action || ''),
    entityType,
    entityId: String(row.entity_id || ''),
    details: String(row.details || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

const NAV_STORAGE_KEY = 'cherry_nav_state_v1';
const VALID_CLIENT_ROUTES: ClientRoute[] = [
  'home',
  'explore',
  'provider-detail',
  'bookings',
  'messages',
  'notifications',
  'profile',
];
const VALID_PROVIDER_ROUTES: ProviderRoute[] = [
  'dashboard',
  'requests',
  'bookings',
  'earnings',
  'profile',
  'messages',
  'notifications',
];
const VALID_ADMIN_ROUTES: AdminRoute[] = [
  'overview',
  'providers',
  'users',
  'bookings',
  'revenue',
  'reports',
  'appeals',
  'admins',
];

type PersistedNavState = {
  uid: string;
  clientRoute: ClientRoute;
  providerRoute: ProviderRoute;
  adminRoute: AdminRoute;
  selectedProviderId: string | null;
  activeConversationId: string | null;
  mobileChatOpen: boolean;
  adminViewActive: boolean;
};

function readPersistedNavState(): PersistedNavState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(NAV_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedNavState>;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    const clientRoute = VALID_CLIENT_ROUTES.includes(parsed.clientRoute as ClientRoute)
      ? (parsed.clientRoute as ClientRoute)
      : 'home';
    const providerRoute = VALID_PROVIDER_ROUTES.includes(parsed.providerRoute as ProviderRoute)
      ? (parsed.providerRoute as ProviderRoute)
      : 'dashboard';
    const adminRoute = VALID_ADMIN_ROUTES.includes(parsed.adminRoute as AdminRoute)
      ? (parsed.adminRoute as AdminRoute)
      : 'overview';
    return {
      uid: parsed.uid,
      clientRoute,
      providerRoute,
      adminRoute,
      selectedProviderId: typeof parsed.selectedProviderId === 'string' ? parsed.selectedProviderId : null,
      activeConversationId: typeof parsed.activeConversationId === 'string' ? parsed.activeConversationId : null,
      mobileChatOpen: Boolean(parsed.mobileChatOpen),
      adminViewActive: Boolean(parsed.adminViewActive),
    };
  } catch {
    return null;
  }
}

function clearPersistedNavState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(NAV_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function SupabaseCherryProvider({ children }: { children: React.ReactNode }) {
  const sb = supabase!;
  const initialNav = useMemo(() => readPersistedNavState(), []);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<CherryAuthUser | null>(null);
  const [userAccount, setUserAccount] = useState<ClientProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  const [adminViewActive, setAdminViewActive] = useState(false);

  const [currency, setCurrencyState] = useState<CurrencyCode>('KES');
  const [selectedLocation, setSelectedLocationState] = useState<string>(() => {
    if (typeof window === 'undefined') return 'All Kenya';
    try {
      return window.localStorage.getItem('cherry_selected_location_v1') || 'All Kenya';
    } catch {
      return 'All Kenya';
    }
  });
  const setSelectedLocation = useCallback((loc: string) => {
    setSelectedLocationState(loc);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('cherry_selected_location_v1', loc);
      } catch {
        // Ignore storage restrictions
      }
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
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [paymentDisputes, setPaymentDisputes] = useState<PaymentDispute[]>([]);
  const [payoutAccount, setPayoutAccount] = useState<ProviderPayoutAccount | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [swipes, setSwipes] = useState<SwipeRecord[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLog[]>([]);
  const [suspensionAppeals, setSuspensionAppeals] = useState<SuspensionAppeal[]>([]);
  const [providerReviews, setProviderReviews] = useState<ProviderReview[]>([]);
  const [mySubmittedReviews, setMySubmittedReviews] = useState<Record<string, number>>({});

  const [clientRoute, setClientRoute] = useState<ClientRoute>(initialNav?.clientRoute ?? 'home');
  const [providerRoute, setProviderRoute] = useState<ProviderRoute>(initialNav?.providerRoute ?? 'dashboard');
  const [adminRoute, setAdminRoute] = useState<AdminRoute>(initialNav?.adminRoute ?? 'overview');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(initialNav?.selectedProviderId ?? null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(initialNav?.activeConversationId ?? null);
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(initialNav?.mobileChatOpen ?? false);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreCategoryFilter, setExploreCategoryFilter] = useState('All');
  const [bookingModalProviderId, setBookingModalProviderId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [emergencyModalOpen, setEmergencyModalOpenState] = useState(false);
  const [liveNotificationBanner, setLiveNotificationBanner] = useState<AppNotification | null>(null);
  const [pendingCallAccept, setPendingCallAccept] = useState<{
    conversationId: string;
    callId: string;
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [providerEditorFocusSection, setProviderEditorFocusSection] = useState<ProfileCompletionSection | null>(null);

  const initialNotifBootedRef = useRef(false);
  const seenNotifIdsRef = useRef<Record<string, boolean>>({});
  const markingReadRef = useRef<Record<string, boolean>>({});
  const markingReadCooldownRef = useRef<Record<string, number>>({});
  const hydratedUidRef = useRef<string | null>(null);
  const userAccountRef = useRef<ClientProfile | null>(null);
  userAccountRef.current = userAccount;

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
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

  const hydrateUserSession = useCallback(async (authUser: SupabaseUser | null) => {
    const mappedAuth = mapSupabaseAuthUser(authUser);
    setFirebaseUser(mappedAuth);

    if (!authUser || !mappedAuth) {
      hydratedUidRef.current = null;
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
      setPaymentRequests([]);
      setPayoutAccount(null);
      setNotifications([]);
      setSwipes([]);
      setReports([]);
      setAdminAuditLogs([]);
      setProviderReviews([]);
      setMySubmittedReviews({});
      initialNotifBootedRef.current = false;
      seenNotifIdsRef.current = {};
      setAuthReady(true);
      return;
    }

    const storedNav = readPersistedNavState();
    if (storedNav && storedNav.uid !== authUser.id) {
      clearPersistedNavState();
      setClientRoute('home');
      setProviderRoute('dashboard');
      setAdminRoute('overview');
      setSelectedProviderId(null);
      setActiveConversationId(null);
      setMobileChatOpen(false);
      setAdminViewActive(false);
    }

    try {
      if (hydratedUidRef.current !== authUser.id) {
        setIsSystemAdmin(false);
        setAdminViewActive(false);
      }

      // Admin access is granted strictly by an existing row in public.admins.
      // No account can ever self-promote or auto-elevate by email on sign-in.
      let adminExists = false;
      try {
        const { data: adminRow, error: adminErr } = await sb
          .from('admins')
          .select('user_id')
          .eq('user_id', authUser.id)
          .maybeSingle();
        if (!adminErr && adminRow?.user_id === authUser.id) {
          adminExists = true;
        }
      } catch (err) {
        console.warn('Could not query admins table:', err);
      }

      setIsSystemAdmin(adminExists);
      if (adminExists && storedNav && storedNav.uid === authUser.id && storedNav.adminViewActive && hydratedUidRef.current !== authUser.id) {
        setAdminViewActive(true);
      } else if (!adminExists) {
        setAdminViewActive(false);
      }

      let userRow: Record<string, any> | null = null;
      let userQueryFailed = false;
      try {
        const { data, error: userErr } = await sb
          .from('users')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (userErr) {
          userQueryFailed = true;
          console.warn('Supabase users query warning:', userErr.message);
          if (userErr.code === '42501') {
            pushToast({
              title: 'Database permissions required',
              description: 'Run the SQL script in /supabase/fix-permissions.sql in your Supabase SQL Editor.',
              variant: 'warning',
            });
          }
        } else {
          userRow = data;
        }
      } catch (err) {
        userQueryFailed = true;
        console.warn('Could not query users table:', err);
      }

      if (userRow) {
        const profile = mapUserRow(userRow);
        hydratedUidRef.current = authUser.id;
        setUserAccount(profile);
        setCurrencyState(profile.preferredCurrency);
        setNeedsOnboarding(false);
      } else if (userQueryFailed && userAccountRef.current?.id === authUser.id) {
        // Keep the current loaded session intact during transient network blips.
      } else {
        hydratedUidRef.current = null;
        setUserAccount(null);
        setNeedsOnboarding(true);
      }
    } catch (err) {
      console.error('Error during session hydration:', err);
      if (userAccountRef.current?.id !== authUser.id) {
        setNeedsOnboarding(true);
      }
    } finally {
      setAuthReady(true);
    }
  }, [sb, pushToast]);

  // Auth listener & OAuth popup / cross-tab sync via BroadcastChannel, postMessage, & storage
  useEffect(() => {
    // Supabase is optional during local setup. Keep the public app usable until
    // VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured.
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    let active = true;

    void sb.auth.getSession().then(({ data }) => {
      if (active) {
        void hydrateUserSession(data.session?.user ?? null);
      }
    });

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      if (
        event === 'TOKEN_REFRESHED' &&
        nextUser &&
        hydratedUidRef.current === nextUser.id &&
        userAccountRef.current?.id === nextUser.id
      ) {
        setFirebaseUser(mapSupabaseAuthUser(nextUser));
        return;
      }
      void hydrateUserSession(nextUser);
    });

    // 1. BroadcastChannel sync (cross-tab/cross-popup on same origin, resilient to Brave shields)
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(CHERRY_AUTH_CHANNEL);
        bc.onmessage = async (event: MessageEvent<CherryOAuthMessage>) => {
          if (!active) return;
          const msg = event.data;
          if (msg && msg.type === 'cherry-supabase-oauth-complete') {
            if (msg.accessToken) {
              try {
                await sb.auth.setSession({
                  access_token: msg.accessToken,
                  refresh_token: msg.refreshToken || '',
                });
              } catch (err) {
                console.warn('Failed to set session from BroadcastChannel:', err);
              }
            }
            const { data: sessionData } = await sb.auth.getSession();
            if (active) void hydrateUserSession(sessionData.session?.user ?? null);
          }
        };
      }
    } catch {
      // BroadcastChannel unavailable
    }

    // 2. Window postMessage listener (for OAuth popup completion)
    const onOAuthMessage = async (event: MessageEvent) => {
      if (!active) return;
      const data = event.data as CherryOAuthMessage | undefined;
      if (data && typeof data === 'object' && data.type === 'cherry-supabase-oauth-complete') {
        if (data.accessToken) {
          try {
            await sb.auth.setSession({
              access_token: data.accessToken,
              refresh_token: data.refreshToken || '',
            });
          } catch (err) {
            console.warn('Failed to set session from postMessage:', err);
          }
        }
        const { data: sessionData } = await sb.auth.getSession();
        if (active) void hydrateUserSession(sessionData.session?.user ?? null);
      }
    };

    // 3. Storage event fallback
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key.startsWith('sb-')) {
        void sb.auth.getSession().then(({ data }) => {
          if (active) void hydrateUserSession(data.session?.user ?? null);
        });
      }
    };

    window.addEventListener('message', onOAuthMessage);
    window.addEventListener('storage', onStorage);

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      try {
        bc?.close();
      } catch {}
      window.removeEventListener('message', onOAuthMessage);
      window.removeEventListener('storage', onStorage);
    };
  }, [sb, hydrateUserSession]);

  // Live subscription: own user profile
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    let activityCheckInFlight = false;
    let lastActivityCheckAt = 0;
    const refreshUser = async () => {
      const { data } = await sb.from('users').select('*').eq('id', uid).maybeSingle();
      if (data) {
        const profile = mapUserRow(data);
        setUserAccount(profile);
        setCurrencyState(profile.preferredCurrency);
      }
    };
    // Revalidate suspension on navigation and ordinary user activity. Supabase
    // RLS remains the enforcement boundary if an action races this check.
    const checkAccountStatusOnActivity = async () => {
      const now = Date.now();
      if (
        activityCheckInFlight ||
        document.visibilityState !== 'visible' ||
        now - lastActivityCheckAt < 1_500
      ) return;
      activityCheckInFlight = true;
      lastActivityCheckAt = now;
      try {
        const { data: userRow } = await sb.from('users').select('*').eq('id', uid).maybeSingle();
        if (userRow) {
          const profile = mapUserRow(userRow);
          setUserAccount(profile);
          setCurrencyState(profile.preferredCurrency);
          if (profile.role === 'provider') {
            const { data: providerRow } = await sb
              .from('providers')
              .select('*')
              .eq('owner_uid', uid)
              .maybeSingle();
            if (providerRow) {
              const provider = mapProviderRow(providerRow);
              setProviders((current) =>
                current.some((item) => item.id === provider.id)
                  ? current.map((item) => item.id === provider.id ? provider : item)
                  : [...current, provider]
              );
            }
          }
        }
      } catch {
        // Transient network failures must not break the user's current gesture.
      } finally {
        activityCheckInFlight = false;
      }
    };

    const channel = sb
      .channel(`sb-user-${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users', filter: `id=eq.${uid}` },
        () => {
          void refreshUser();
        }
      )
      .subscribe();
    const statusRefresh = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshUser();
    }, 30_000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshUser();
        void checkAccountStatusOnActivity();
      }
    };
    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown', 'pointermove', 'touchstart', 'keydown', 'click', 'scroll', 'popstate',
    ];
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, checkAccountStatusOnActivity, { passive: true })
    );
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(statusRefresh);
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, checkAccountStatusOnActivity)
      );
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding]);

  // Keep a lightweight last-seen timestamp for chat presence. Only write while
  // the app is visible so background tabs do not make an account look active.
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!authReady || !uid || needsOnboarding || userAccount?.accountStatus === 'suspended') return;

    const updateLastSeen = () => {
      if (document.visibilityState !== 'visible') return;
      void Promise.resolve(
        sb.from('users').update({ last_seen_at: new Date().toISOString() }).eq('id', uid)
      ).catch(() => {});
    };
    updateLastSeen();
    const interval = window.setInterval(updateLastSeen, 60_000);
    document.addEventListener('visibilitychange', updateLastSeen);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', updateLastSeen);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, userAccount?.accountStatus]);

  // Live subscription: Providers
  const refreshProviders = useCallback(async () => {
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
    } finally {
      setProvidersLoaded(true);
    }
  }, [sb, isSystemAdmin, adminViewActive, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshProviders();
    const channel = sb
      .channel(`sb-providers-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'providers' }, () => {
        void refreshProviders();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshProviders]);

  // Live subscription: Bookings
  const refreshBookings = useCallback(async () => {
    if (!firebaseUser?.uid) return;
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
      if (!error && data) {
        setBookings(data.map(mapBookingRow));
      }
    } finally {
      setBookingsLoaded(true);
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshBookings();
    const channel = sb
      .channel(`sb-bookings-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, () => {
        void refreshBookings();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshBookings]);

  // Live subscription: Conversations
  const refreshConversations = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    try {
      const { data, error } = await sb
        .from('conversations')
        .select('*')
        .or(`client_id.eq.${uid},provider_owner_uid.eq.${uid}`)
        .order('updated_at', { ascending: false })
        .limit(60);
      if (!error && data) {
        setConversations(data.map(mapConversationRow));
      }
    } finally {
      setConversationsLoaded(true);
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshConversations();
    const channel = sb
      .channel(`sb-conversations-${firebaseUser.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, () => {
        void refreshConversations();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, refreshConversations]);

  // Live subscription: Active chat messages
  const refreshActiveMessages = useCallback(async () => {
    if (!activeConversationId) {
      setActiveMessages([]);
      return;
    }
    const { data, error } = await sb
      .from('messages')
      .select('*')
      .eq('conversation_id', activeConversationId)
      .order('created_at', { ascending: true })
      .limit(100);
    if (!error && data) {
      setActiveMessages(data.map(mapMessageRow));
    }
  }, [sb, activeConversationId]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding || !activeConversationId) {
      setActiveMessages([]);
      return;
    }
    void refreshActiveMessages();
    const channel = sb
      .channel(`sb-messages-${activeConversationId}`)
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

  // Live subscription: Chat Payment Requests
  const refreshPaymentRequests = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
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
    if (!error && data) {
      setPaymentRequests(data.map(mapPaymentRequestRow));
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  const refreshPaymentTransactions = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const { data } = isSystemAdmin && adminViewActive
      ? await sb.from('payment_transactions').select('*').order('created_at', { ascending: false }).limit(100)
      : await sb.from('payment_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100);
    if (data) {
      setPaymentTransactions(data.map((row: any) => ({
        id: row.id,
        paymentRequestId: row.payment_request_id,
        bookingId: row.booking_id,
        userId: row.user_id,
        transactionType: row.transaction_type,
        phoneNumber: row.phone_number,
        amountKes: row.amount_kes,
        status: row.status,
        externalReference: row.external_reference,
        giftedTransactionId: row.gifted_transaction_id,
        mpesaReceiptNumber: row.mpesa_receipt_number,
        errorMessage: row.error_message,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })));
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  const refreshPaymentDisputes = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const { data } = isSystemAdmin && adminViewActive
      ? await sb.from('payment_disputes').select('*').order('created_at', { ascending: false }).limit(100)
      : await sb.from('payment_disputes').select('*').eq('opened_by_id', uid).order('created_at', { ascending: false }).limit(100);
    if (data) {
      setPaymentDisputes(data.map((row: any) => ({
        id: row.id,
        bookingId: row.booking_id,
        paymentRequestId: row.payment_request_id,
        openedById: row.opened_by_id,
        openedByRole: row.opened_by_role,
        reason: row.reason,
        details: row.details,
        status: row.status,
        adminNotes: row.admin_notes,
        resolutionActorId: row.resolution_actor_id,
        resolvedAt: row.resolved_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })));
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  const refreshPayoutAccount = useCallback(async () => {
    if (!firebaseUser?.uid || activeRole !== 'provider') return;
    const uid = firebaseUser.uid;
    const { data } = await sb.from('provider_payout_accounts').select('*').eq('user_id', uid).maybeSingle();
    if (data) {
      setPayoutAccount({
        id: data.id,
        providerId: data.provider_id,
        userId: data.user_id,
        mpesaPhone: data.mpesa_phone,
        accountName: data.account_name,
        verified: data.verified,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      });
    } else {
      setPayoutAccount(null);
    }
  }, [sb, firebaseUser?.uid, activeRole]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding || activeRole !== 'provider') return;
    void refreshPayoutAccount();
  }, [authReady, firebaseUser?.uid, needsOnboarding, activeRole, refreshPayoutAccount]);

  const refreshAllFeeds = useCallback(async () => {
    await Promise.all([
      refreshProviders(),
      refreshBookings(),
      refreshConversations(),
      refreshPaymentRequests(),
    ]);
  }, [refreshProviders, refreshBookings, refreshConversations, refreshPaymentRequests]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshPaymentRequests();
    const channel = sb
      .channel(`sb-payments-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_requests' }, () => {
        void refreshPaymentRequests();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshPaymentRequests]);

  // Live subscription: Notifications + Live banner
  const refreshNotifications = useCallback(async () => {
    if (!firebaseUser?.uid) return;
    const uid = firebaseUser.uid;
    const { data, error } = await sb
      .from('notifications')
      .select('*')
      .eq('recipient_id', uid)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      const list = data.filter((row) => row.type === 'payment').map(mapNotificationRow);
      if (initialNotifBootedRef.current) {
        const newlyArrived = list.find((n) => !seenNotifIdsRef.current[n.id] && !n.read);
        if (newlyArrived) {
          setLiveNotificationBanner(newlyArrived);
        }
      }
      for (const n of list) {
        seenNotifIdsRef.current[n.id] = true;
      }
      initialNotifBootedRef.current = true;
      setNotifications(list);
    }
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    void refreshNotifications();
    const channel = sb
      .channel(`sb-notifs-${uid}`)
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

  // Live subscription: Swipes
  const refreshSwipes = useCallback(async () => {
    if (!firebaseUser?.uid) return;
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
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshSwipes();
  }, [authReady, firebaseUser?.uid, needsOnboarding, refreshSwipes]);

  // Live subscription: Reviews for selected provider detail
  const refreshSelectedReviews = useCallback(async () => {
    if (!selectedProviderId) {
      setProviderReviews([]);
      return;
    }
    const { data, error } = await sb
      .from('provider_reviews')
      .select('*')
      .eq('provider_id', selectedProviderId)
      .eq('verified_booking', true)
      .order('created_at', { ascending: false })
      .limit(30);
    if (!error && data) {
      setProviderReviews(
        data.map((row) => ({
          id: String(row.id || ''),
          clientId: String(row.client_id || ''),
          providerId: String(row.provider_id || selectedProviderId),
          clientName: String(row.client_name || 'Member'),
          rating: Number(row.rating || 5),
          date: String(row.created_at || new Date().toISOString()).slice(0, 10),
          comment: String(row.comment || ''),
          serviceTitle: String(row.service_title || ''),
          verifiedBooking: Boolean(row.verified_booking),
        }))
      );
    }
  }, [sb, selectedProviderId]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !selectedProviderId) {
      setProviderReviews([]);
      return;
    }
    void refreshSelectedReviews();
    const channel = sb
      .channel(`sb-reviews-${selectedProviderId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'provider_reviews',
          filter: `provider_id=eq.${selectedProviderId}`,
        },
        () => {
          void refreshSelectedReviews();
        }
      )
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, selectedProviderId, refreshSelectedReviews]);

  const refreshMySubmittedReviews = useCallback(async () => {
    const uid = firebaseUser?.uid;
    if (!uid) {
      setMySubmittedReviews({});
      return;
    }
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
  }, [sb, firebaseUser?.uid]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) {
      setMySubmittedReviews({});
      return;
    }
    void refreshMySubmittedReviews();
  }, [authReady, firebaseUser?.uid, refreshMySubmittedReviews]);

  // Live subscription: Reports
  const refreshReports = useCallback(async () => {
    if (!firebaseUser?.uid) return;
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
    if (!error && data) {
      setReports(data.map(mapReportRow));
    }
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    void refreshReports();
    const channel = sb
      .channel(`sb-reports-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => {
        void refreshReports();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, needsOnboarding, adminViewActive, refreshReports]);

  const refreshSuspensionAppeals = useCallback(async () => {
    if (!firebaseUser?.uid) {
      setSuspensionAppeals([]);
      return;
    }
    const query = sb.from('suspension_appeals').select('*').order('created_at', { ascending: false }).limit(200);
    const { data, error } = isSystemAdmin && adminViewActive
      ? await query
      : await query.eq('user_id', firebaseUser.uid).limit(20);
    if (!error && data) setSuspensionAppeals(data.map(mapSuspensionAppealRow));
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) {
      setSuspensionAppeals([]);
      return;
    }
    void refreshSuspensionAppeals();
    const channel = sb
      .channel(`sb-suspension-appeals-${firebaseUser.uid}-${adminViewActive ? 'admin' : 'user'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'suspension_appeals' }, () => {
        void refreshSuspensionAppeals();
      })
      .subscribe();
    return () => { void sb.removeChannel(channel); };
  }, [sb, authReady, firebaseUser?.uid, adminViewActive, refreshSuspensionAppeals]);

  // Admin-only immutable audit log
  const refreshAdminAuditLogs = useCallback(async () => {
    if (!firebaseUser?.uid || !isSystemAdmin || !adminViewActive) {
      setAdminAuditLogs([]);
      return;
    }
    const { data, error } = await sb
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205') {
        setAdminAuditLogs([]);
        return;
      }
      console.warn('Could not load admin audit logs:', error.message);
      return;
    }
    setAdminAuditLogs((data || []).map(mapAdminAuditLogRow));
  }, [sb, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !isSystemAdmin || !adminViewActive) {
      setAdminAuditLogs([]);
      return;
    }
    void refreshAdminAuditLogs();
    const channel = sb
      .channel(`sb-admin-audit-${firebaseUser.uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_audit_logs' }, () => {
        void refreshAdminAuditLogs();
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, isSystemAdmin, adminViewActive, refreshAdminAuditLogs]);

  const logAdminAudit = useCallback(
    async (
      action: string,
      entityType: AdminAuditLog['entityType'],
      entityId: string,
      details: string
    ) => {
      const uid = firebaseUser?.uid;
      if (!uid || !isSystemAdmin || !adminViewActive) return;
      const adminName = (
        userAccount?.displayName ||
        userAccount?.email ||
        firebaseUser.email ||
        'Admin'
      )
        .trim()
        .slice(0, 120);
      const safeAction = action.slice(0, 80);
      const safeEntityId = entityId.slice(0, 120);
      const safeDetails = details.slice(0, 800);
      const nowIso = new Date().toISOString();
      const { data: inserted, error } = await sb
        .from('admin_audit_logs')
        .insert({
          admin_id: uid,
          admin_name: adminName,
          action: safeAction,
          entity_type: entityType,
          entity_id: safeEntityId,
          details: safeDetails,
          created_at: nowIso,
        })
        .select('id, created_at')
        .maybeSingle();
      if (error) {
        if (error.code === '42P01' || error.code === 'PGRST205') return;
        console.warn('Audit log write skipped:', error.message);
        return;
      }
      const entryId = inserted?.id
        ? String(inserted.id)
        : typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}`;
      setAdminAuditLogs((prev) =>
        [
          {
            id: entryId,
            adminId: uid,
            adminName,
            action: safeAction,
            entityType,
            entityId: safeEntityId,
            details: safeDetails,
            createdAt: inserted?.created_at ? String(inserted.created_at) : nowIso,
          },
          ...prev,
        ].slice(0, 200)
      );
    },
    [sb, firebaseUser?.uid, firebaseUser?.email, userAccount?.displayName, userAccount?.email, isSystemAdmin, adminViewActive]
  );

  // Admin-only Users list
  const refreshAllUsers = useCallback(async () => {
    if (!isSystemAdmin || !adminViewActive) {
      setAllUsers([]);
      return;
    }
    const { data, error } = await sb.from('users').select('*').limit(100);
    if (!error && data) {
      setAllUsers(data.map(mapUserRow));
    }
  }, [sb, isSystemAdmin, adminViewActive]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !isSystemAdmin || !adminViewActive) {
      setAllUsers([]);
      return;
    }
    void refreshAllUsers();
    const channel = sb
      .channel(`sb-admin-users-${firebaseUser.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => {
        void refreshAllUsers();
      })
      .subscribe();

    return () => {
      void sb.removeChannel(channel);
    };
  }, [sb, authReady, firebaseUser?.uid, isSystemAdmin, adminViewActive, refreshAllUsers]);

  // Own Provider Profile
  const activeProvider = useMemo(() => {
    if (!firebaseUser?.uid) return null;
    return providers.find((p) => p.ownerUid === firebaseUser.uid) ?? null;
  }, [providers, firebaseUser?.uid]);

  // Location & Distance helpers
  const requestUserLocation = useCallback(() => {
    if (!navigator.geolocation) {
      pushToast({
        title: 'Geolocation unavailable',
        description: 'Using Nairobi central hub coordinates.',
        variant: 'info',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationLabel('Your live location');
        pushToast({
          title: 'Location updated',
          description: 'Distances sorted from your current position.',
          variant: 'success',
        });
      },
      () => {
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
          title: 'Using selected location center',
          description: 'Enable browser location permission anytime for live GPS proximity.',
          variant: 'info',
        });
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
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
      if (firebaseUser?.uid && userAccount) {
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
        (n) => n.recipientRole === 'client' && n.recipientId === firebaseUser?.uid && !n.read
      ).length,
    [notifications, firebaseUser?.uid]
  );

  const unreadProviderNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => n.recipientRole === 'provider' && n.recipientId === firebaseUser?.uid && !n.read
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

  // History navigation (identical behavior)
  type CherryNavSnapshot = {
    role: UserRole;
    clientRoute: ClientRoute;
    providerRoute: ProviderRoute;
    adminRoute: AdminRoute;
    selectedProviderId: string | null;
    activeConversationId: string | null;
    mobileChatOpen: boolean;
    modal: 'booking' | 'report' | 'emergency' | null;
    bookingModalProviderId: string | null;
    reportTarget: ReportTarget | null;
  };
  type CherryHistoryState = CherryNavSnapshot & {
    __cherryNav: true;
    depth: number;
  };

  const navSnapshotRef = useRef<CherryNavSnapshot>({
    role: activeRole,
    clientRoute,
    providerRoute,
    adminRoute,
    selectedProviderId,
    activeConversationId,
    mobileChatOpen,
    modal: bookingModalProviderId
      ? 'booking'
      : reportTarget
      ? 'report'
      : emergencyModalOpen
      ? 'emergency'
      : null,
    bookingModalProviderId,
    reportTarget,
  });
  navSnapshotRef.current = {
    role: activeRole,
    clientRoute,
    providerRoute,
    adminRoute,
    selectedProviderId,
    activeConversationId,
    mobileChatOpen,
    modal: bookingModalProviderId
      ? 'booking'
      : reportTarget
      ? 'report'
      : emergencyModalOpen
      ? 'emergency'
      : null,
    bookingModalProviderId,
    reportTarget,
  };

  const historyDepthRef = useRef(0);
  const historyBootedRef = useRef(false);
  const historyStackRef = useRef<CherryHistoryState[]>([]);

  const applyNavSnapshot = useCallback(
    (snap: CherryNavSnapshot) => {
      if (isSystemAdmin) setAdminViewActive(snap.role === 'admin');
      setClientRoute(snap.clientRoute);
      setProviderRoute(snap.providerRoute);
      setAdminRoute(snap.adminRoute);
      setSelectedProviderId(snap.selectedProviderId);
      setActiveConversationId(snap.activeConversationId);
      setMobileChatOpen(snap.mobileChatOpen);
      setBookingModalProviderId(snap.modal === 'booking' ? snap.bookingModalProviderId : null);
      setReportTarget(snap.modal === 'report' ? snap.reportTarget : null);
      setEmergencyModalOpenState(snap.modal === 'emergency');
    },
    [isSystemAdmin]
  );

  const isSameVisibleAct = (a: CherryNavSnapshot, b: CherryNavSnapshot): boolean => {
    if (
      a.role !== b.role ||
      a.modal !== b.modal ||
      a.bookingModalProviderId !== b.bookingModalProviderId
    ) {
      return false;
    }
    if (a.role === 'client') {
      if (a.clientRoute !== b.clientRoute) return false;
      if (a.clientRoute === 'provider-detail' && a.selectedProviderId !== b.selectedProviderId) {
        return false;
      }
      if (a.clientRoute === 'messages') {
        if (a.mobileChatOpen !== b.mobileChatOpen) return false;
        if (a.mobileChatOpen && a.activeConversationId !== b.activeConversationId) return false;
      }
      return true;
    }
    if (a.role === 'provider') {
      if (a.providerRoute !== b.providerRoute) return false;
      if (a.providerRoute === 'messages') {
        if (a.mobileChatOpen !== b.mobileChatOpen) return false;
        if (a.mobileChatOpen && a.activeConversationId !== b.activeConversationId) return false;
      }
      return true;
    }
    return a.adminRoute === b.adminRoute;
  };

  const pushHistoryAct = useCallback((next: CherryNavSnapshot) => {
    if (typeof window === 'undefined' || window.location.pathname === '/get-app') return;
    const prev = navSnapshotRef.current;
    if (isSameVisibleAct(prev, next)) return;

    const currentHistory = window.history.state as (CherryHistoryState & { __cherryOverlay?: string }) | null;
    if (currentHistory?.__cherryNav && currentHistory.modal && next.modal === null) {
      const updatedState: CherryHistoryState = {
        ...next,
        __cherryNav: true,
        depth: currentHistory.depth,
      };
      window.history.replaceState(updatedState, '');
      historyDepthRef.current = updatedState.depth;
      historyStackRef.current[updatedState.depth] = updatedState;
      navSnapshotRef.current = next;
      return;
    }

    const nextDepth = historyDepthRef.current + 1;
    const entry: CherryHistoryState = { ...next, __cherryNav: true, depth: nextDepth };
    window.history.pushState(entry, '');
    historyDepthRef.current = nextDepth;
    historyStackRef.current = [...historyStackRef.current.slice(0, nextDepth), entry];
    navSnapshotRef.current = next;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!authReady || !firebaseUser || needsOnboarding || window.location.pathname === '/get-app') {
      historyBootedRef.current = false;
      return;
    }

    if (!historyBootedRef.current) {
      historyBootedRef.current = true;
      const rootEntry: CherryHistoryState = {
        ...navSnapshotRef.current,
        __cherryNav: true,
        depth: 0,
      };
      window.history.replaceState(rootEntry, '');
      historyDepthRef.current = 0;
      historyStackRef.current = [rootEntry];
    }

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as CherryHistoryState | null;
      if (state?.__cherryNav) {
        historyDepthRef.current = typeof state.depth === 'number' ? state.depth : 0;
        historyStackRef.current[historyDepthRef.current] = state;
        navSnapshotRef.current = state;
        applyNavSnapshot(state);
        return;
      }

      const cur = navSnapshotRef.current;
      const isAtRootScreen =
        !cur.modal &&
        !cur.mobileChatOpen &&
        ((cur.role === 'client' && cur.clientRoute === 'home') ||
          (cur.role === 'provider' && cur.providerRoute === 'dashboard') ||
          (cur.role === 'admin' && cur.adminRoute === 'overview'));
      if (!isAtRootScreen) {
        const rootSnap: CherryHistoryState = {
          __cherryNav: true,
          depth: 0,
          role: cur.role,
          clientRoute: 'home',
          providerRoute: 'dashboard',
          adminRoute: 'overview',
          selectedProviderId: null,
          activeConversationId: cur.activeConversationId,
          mobileChatOpen: false,
          modal: null,
          bookingModalProviderId: null,
          reportTarget: null,
        };
        window.history.pushState(rootSnap, '');
        historyDepthRef.current = 0;
        historyStackRef.current = [rootSnap];
        navSnapshotRef.current = rootSnap;
        applyNavSnapshot(rootSnap);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [authReady, firebaseUser, needsOnboarding, applyNavSnapshot]);

  // Persist current route/chat selection per signed-in user so page refreshes
  // or mobile tab reloads keep the user right where they were.
  useEffect(() => {
    if (typeof window === 'undefined' || !authReady || !firebaseUser?.uid || needsOnboarding) return;
    try {
      const payload: PersistedNavState = {
        uid: firebaseUser.uid,
        clientRoute,
        providerRoute,
        adminRoute,
        selectedProviderId,
        activeConversationId,
        mobileChatOpen,
        adminViewActive: isSystemAdmin && adminViewActive,
      };
      window.sessionStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [
    authReady,
    firebaseUser?.uid,
    needsOnboarding,
    clientRoute,
    providerRoute,
    adminRoute,
    selectedProviderId,
    activeConversationId,
    mobileChatOpen,
    isSystemAdmin,
    adminViewActive,
  ]);

  const navigateClient = useCallback(
    (
      route: ClientRoute,
      options?: { providerId?: string; search?: string; category?: string; conversationId?: string }
    ) => {
      const nextProviderId = options?.providerId ?? navSnapshotRef.current.selectedProviderId;
      const nextConvId =
        options?.conversationId !== undefined
          ? options.conversationId
          : navSnapshotRef.current.activeConversationId;
      const nextMobileChatOpen =
        route === 'messages' ? options?.conversationId !== undefined : false;

      if (options?.providerId) setSelectedProviderId(options.providerId);
      if (options?.search !== undefined) setExploreSearchQuery(options.search);
      if (options?.category !== undefined) setExploreCategoryFilter(options.category);
      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setMobileChatOpen(nextMobileChatOpen);
      setClientRoute(route);
      setBookingModalProviderId(null);
      setReportTarget(null);
      setEmergencyModalOpenState(false);

      pushHistoryAct({
        ...navSnapshotRef.current,
        role: isSystemAdmin && adminViewActive ? 'admin' : 'client',
        clientRoute: route,
        selectedProviderId: nextProviderId,
        activeConversationId: nextConvId,
        mobileChatOpen: nextMobileChatOpen,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushHistoryAct, isSystemAdmin, adminViewActive]
  );

  const navigateProvider = useCallback(
    (route: ProviderRoute, options?: { conversationId?: string }) => {
      const nextConvId =
        options?.conversationId !== undefined
          ? options.conversationId
          : navSnapshotRef.current.activeConversationId;
      const nextMobileChatOpen =
        route === 'messages' ? options?.conversationId !== undefined : false;

      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setMobileChatOpen(nextMobileChatOpen);
      setProviderRoute(route);
      setBookingModalProviderId(null);
      setReportTarget(null);
      setEmergencyModalOpenState(false);

      pushHistoryAct({
        ...navSnapshotRef.current,
        role: isSystemAdmin && adminViewActive ? 'admin' : 'provider',
        providerRoute: route,
        activeConversationId: nextConvId,
        mobileChatOpen: nextMobileChatOpen,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushHistoryAct, isSystemAdmin, adminViewActive]
  );

  const navigateAdmin = useCallback(
    (route: AdminRoute) => {
      setAdminRoute(route);
      setBookingModalProviderId(null);
      setReportTarget(null);
      setEmergencyModalOpenState(false);
      pushHistoryAct({
        ...navSnapshotRef.current,
        role: 'admin',
        adminRoute: route,
        mobileChatOpen: false,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pushHistoryAct]
  );

  const openConversation = useCallback(
    (conversationId: string) => {
      setActiveConversationId(conversationId);
      setMobileChatOpen(true);
      pushHistoryAct({
        ...navSnapshotRef.current,
        activeConversationId: conversationId,
        mobileChatOpen: true,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
    },
    [pushHistoryAct]
  );

  const closeMobileChat = useCallback(() => {
    const prev = historyStackRef.current[historyDepthRef.current - 1];
    const route = navSnapshotRef.current.role === 'provider' ? prev?.providerRoute : prev?.clientRoute;
    if (
      typeof window !== 'undefined' &&
      historyDepthRef.current > 0 &&
      prev &&
      route === 'messages' &&
      !prev.mobileChatOpen
    ) {
      window.history.back();
      return;
    }
    setMobileChatOpen(false);
    pushHistoryAct({
      ...navSnapshotRef.current,
      mobileChatOpen: false,
      modal: null,
      bookingModalProviderId: null,
      reportTarget: null,
    });
  }, [pushHistoryAct]);

  const goBack = useCallback(
    (fallbackClientRoute: ClientRoute = 'home') => {
      if (typeof window !== 'undefined' && historyDepthRef.current > 0) {
        window.history.back();
        return;
      }
      if (navSnapshotRef.current.mobileChatOpen) {
        setMobileChatOpen(false);
        return;
      }
      if (navSnapshotRef.current.role === 'provider') {
        navigateProvider('dashboard');
      } else if (navSnapshotRef.current.role === 'admin') {
        navigateAdmin('overview');
      } else {
        navigateClient(fallbackClientRoute);
      }
    },
    [navigateClient, navigateProvider, navigateAdmin]
  );

  const openBookingModal = useCallback(
    (providerId: string) => {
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
      pushHistoryAct({
        ...navSnapshotRef.current,
        modal: 'booking',
        bookingModalProviderId: providerId,
        reportTarget: null,
      });
    },
    [pushHistoryAct, providers, firebaseUser?.uid, isSystemAdmin, pushToast]
  );

  const closeBookingModal = useCallback((skipHistoryBack = false) => {
    if (
      !skipHistoryBack &&
      typeof window !== 'undefined' &&
      (window.history.state as CherryHistoryState | null)?.modal === 'booking' &&
      historyDepthRef.current > 0
    ) {
      window.history.back();
      return;
    }
    setBookingModalProviderId(null);
  }, []);

  const openReportModal = useCallback(
    (target: ReportTarget) => {
      setReportTarget(target);
      pushHistoryAct({
        ...navSnapshotRef.current,
        modal: 'report',
        reportTarget: target,
        bookingModalProviderId: null,
      });
    },
    [pushHistoryAct]
  );

  const closeReportModal = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      (window.history.state as CherryHistoryState | null)?.modal === 'report' &&
      historyDepthRef.current > 0
    ) {
      window.history.back();
      return;
    }
    setReportTarget(null);
  }, []);

  const setEmergencyModalOpen = useCallback(
    (open: boolean) => {
      if (open) {
        setEmergencyModalOpenState(true);
        pushHistoryAct({
          ...navSnapshotRef.current,
          modal: 'emergency',
          bookingModalProviderId: null,
          reportTarget: null,
        });
      } else if (
        typeof window !== 'undefined' &&
        (window.history.state as CherryHistoryState | null)?.modal === 'emergency' &&
        historyDepthRef.current > 0
      ) {
        window.history.back();
      } else {
        setEmergencyModalOpenState(false);
      }
    },
    [pushHistoryAct]
  );

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      pushToast({
        title: 'Sign-in is not configured',
        description: 'Add your Supabase URL and anon key to the local environment, then restart the app.',
        variant: 'warning',
      });
      return;
    }

    try {
      const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
      const redirectUrl = window.location.origin;

      if (isEmbedded) {
        const { data, error } = await sb.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: redirectUrl,
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (!data?.url) throw new Error('Could not initialize Google Sign-In.');

        const popup = window.open(
          data.url,
          'cherry_supabase_google_oauth',
          'width=540,height=680,menubar=no,toolbar=no,location=yes,status=yes'
        );
        if (!popup) {
          window.location.assign(data.url);
          return;
        }

        await new Promise<void>((resolve) => {
          const startedAt = Date.now();
          const poll = window.setInterval(async () => {
            const { data: sessionData } = await sb.auth.getSession();
            if (sessionData.session) {
              window.clearInterval(poll);
              try {
                if (!popup.closed) popup.close();
              } catch {}
              resolve();
            } else if (popup.closed || Date.now() - startedAt > 120_000) {
              window.clearInterval(poll);
              resolve();
            }
          }, 500);
        });
        return;
      }

      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      console.error('Sign-in error:', err);
      pushToast({
        title: 'Sign-in interrupted',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  }, [sb, pushToast]);

  const completeOnboarding = useCallback(
    async (payload: {
      role: 'client' | 'provider';
      displayName: string;
      neighborhood: string;
      age: number;
      bio?: string;
      phone?: string;
    }) => {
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
        console.error('Could not check existing account in Supabase:', existingUserErr);
        pushToast({
          title: 'Could not verify account',
          description: [
            existingUserErr.message,
            existingUserErr.details,
            existingUserErr.hint,
            existingUserErr.code ? `Code: ${existingUserErr.code}` : '',
          ].filter(Boolean).join(' '),
          variant: 'error',
        });
        return;
      }

      // Use INSERT for brand-new accounts so Postgres never evaluates UPDATE restrictive
      // RLS policies (users_suspended_update_lock) via INSERT ... ON CONFLICT DO UPDATE.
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
        console.error('Could not save account in Supabase:', userInsertErr);
        pushToast({
          title: 'Could not save account',
          description: [
            userInsertErr.message,
            userInsertErr.details,
            userInsertErr.hint,
            userInsertErr.code ? `Code: ${userInsertErr.code}` : '',
          ].filter(Boolean).join(' '),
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
          console.error('Could not check existing companion profile in Supabase:', existingProviderErr);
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
          console.error('Could not save companion profile in Supabase:', provInsertErr);
          pushToast({
            title: 'Could not save companion profile',
            description: [
              provInsertErr.message,
              provInsertErr.details,
              provInsertErr.hint,
              provInsertErr.code ? `Code: ${provInsertErr.code}` : '',
            ].filter(Boolean).join(' '),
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
        description: `Welcome to cherry Nairobi, ${cleanName}.`,
        variant: 'success',
      });
    },
    [sb, currency, pushToast, hydrateUserSession]
  );

  const setAdminMode = useCallback(
    (enabled: boolean) => {
      if (!isSystemAdmin) return;
      setAdminViewActive(enabled);
      if (enabled) setAdminRoute('overview');
      pushHistoryAct({
        ...navSnapshotRef.current,
        role: enabled ? 'admin' : userAccount?.role ?? 'client',
        adminRoute: enabled ? 'overview' : navSnapshotRef.current.adminRoute,
        mobileChatOpen: false,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
    },
    [isSystemAdmin, pushHistoryAct, userAccount?.role]
  );

  const logout = useCallback(async () => {
    if (!supabase) return;
    clearPersistedNavState();
    await sb.auth.signOut();
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [sb, pushToast]);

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
      if (!firebaseUser?.uid || !userAccount) return;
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
      pushHistoryAct({
        ...navSnapshotRef.current,
        role: isSystemAdmin && adminViewActive ? 'admin' : 'client',
        clientRoute: 'provider-detail',
        selectedProviderId: providerId,
        mobileChatOpen: false,
        modal: null,
        bookingModalProviderId: null,
        reportTarget: null,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (firebaseUser?.uid && userAccount) {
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
    [sb, firebaseUser?.uid, userAccount, pushHistoryAct, isSystemAdmin, adminViewActive, providers, pushToast]
  );

  const recordSwipe = useCallback(
    async (providerId: string, direction: 'left' | 'right') => {
      const uid = firebaseUser?.uid;
      if (!uid) return;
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
      if (!firebaseUser?.uid) return;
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
      }
    },
    [sb, firebaseUser?.uid, pushToast]
  );

  const submitBookingRequest = useCallback(
    async (input: CreateBookingInput): Promise<Booking | null> => {
      const uid = firebaseUser?.uid;
      if (!uid || !userAccount) return null;
      const provider = providers.find((p) => p.id === input.providerId);
      if (!provider || (!isProviderPubliclyVisible(provider) && provider.ownerUid !== uid && !isSystemAdmin)) {
        pushToast({
          title: 'Booking unavailable',
          description: 'This companion profile is not currently accepting bookings.',
          variant: 'warning',
        });
        return null;
      }
      const service = provider?.services.find((s) => s.id === input.serviceId) ??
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

      if (!userCoords) {
        requestUserLocation();
      }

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
          title: `Request sent & location enabled`,
          body: `Reference ${referenceCode} sent to ${provider.displayName}. Live location sharing is now active.`,
          read: false,
          related_booking_id: bookingId,
          created_at: nowIso,
          updated_at: nowIso,
        },
      ]);

      void refreshBookings();
      pushToast({
        title: 'Booking submitted · Location active',
        description: `${referenceCode} sent to ${provider.displayName} with live location enabled.`,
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
    [sb, firebaseUser?.uid, userAccount, providers, userCoords, requestUserLocation, pushToast, refreshBookings]
  );

  const acceptBookingRequest = useCallback(
    async (bookingId: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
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
        pushToast({
          title: 'Request accepted',
          description: `${target.clientName} has been notified.`,
          variant: 'success',
        });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const rejectBookingRequest = useCallback(
    async (bookingId: string, reason?: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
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
      if (!uid || !target) return;
      const nowIso = new Date().toISOString();

      const hasHeldEscrow =
        nextStatus === 'completed' &&
        paymentRequests.some(
          (pr) =>
            pr.status === 'held_in_escrow' &&
            (pr.bookingId === bookingId ||
              (pr.clientId === target.clientId && pr.providerId === target.providerId))
        );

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
          body: hasHeldEscrow
            ? `Marked completed by ${target.providerName}. Open chat to release held Cherry escrow funds.`
            : `Status changed to ${nextStatus.replace('_', ' ')} by ${target.providerName}.`,
          read: false,
          related_booking_id: target.id,
          created_at: nowIso,
          updated_at: nowIso,
        });
        void refreshBookings();
        pushToast({
          title: 'Booking status updated',
          description: hasHeldEscrow
            ? `${target.referenceCode} completed — awaiting client to release held escrow funds.`
            : `${target.referenceCode} is now ${nextStatus.replace('_', ' ')}.`,
          variant: 'success',
        });
      }
    },
    [sb, firebaseUser?.uid, bookings, paymentRequests, pushToast, refreshBookings]
  );

  const cancelBooking = useCallback(
    async (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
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
        const notifs: any[] = [];
        if (by !== 'provider') {
          notifs.push({
            id: generateId('ntf'),
            sender_id: uid,
            recipient_id: target.providerOwnerUid,
            recipient_role: 'provider',
            type: 'booking_cancelled',
            title: `Booking cancelled (${target.referenceCode})`,
            body: `${target.clientName} cancelled ${target.serviceTitle}. Reason: ${note}`,
            read: false,
            related_booking_id: target.id,
            created_at: nowIso,
            updated_at: nowIso,
          });
        }
        if (by !== 'client') {
          notifs.push({
            id: generateId('ntf'),
            sender_id: uid,
            recipient_id: target.clientId,
            recipient_role: 'client',
            type: 'booking_cancelled',
            title: `Booking cancelled (${target.referenceCode})`,
            body: `${target.serviceTitle} was cancelled. Reason: ${note}`,
            read: false,
            related_booking_id: target.id,
            created_at: nowIso,
            updated_at: nowIso,
          });
        }
        if (notifs.length) await sb.from('notifications').insert(notifs);
        void refreshBookings();
        pushToast({
          title: 'Booking cancelled',
          description: `${target.referenceCode} moved to Cancelled.`,
          variant: 'warning',
        });
      }
    },
    [sb, firebaseUser?.uid, bookings, pushToast, refreshBookings]
  );

  const toggleLocationConsent = useCallback(
    async (bookingId: string, _party: 'client' | 'provider') => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      requestUserLocation();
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
        pushToast({
          title: 'Live location refreshed',
          description: 'Location sharing remains forced ON while this booking is active.',
          variant: 'info',
        });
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
      if (!uid || !target || !prov) return;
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
      if (!uid || !pr) return false;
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
      if (!activeProvider) return;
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

  // Messaging
  const startOrOpenConversation = useCallback(
    async (providerId: string, initialPrompt?: string): Promise<string | null> => {
      const uid = firebaseUser?.uid;
      if (!uid || !userAccount) {
        pushToast({
          title: 'Sign in required',
          description: 'Please sign in to message companions directly.',
          variant: 'warning',
        });
        return null;
      }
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
        const { data: convRow } = await sb
          .from('conversations')
          .select('*')
          .eq('id', convId)
          .maybeSingle();
        if (convRow) {
          existingConv = mapConversationRow(convRow);
        }
      }

      if (existingConv) {
        const clientPhoto = userAccount.avatarUrl?.trim();
        if (clientPhoto && existingConv.clientPhoto !== clientPhoto) {
          const { error: photoErr } = await sb
            .from('conversations')
            .update({ client_photo: clientPhoto.slice(0, 200000) })
            .eq('id', existingConv.id);
          if (!photoErr) {
            existingConv.clientPhoto = clientPhoto.slice(0, 200000);
            void refreshConversations();
          }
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
          await sb.from('notifications').insert({
            id: generateId('ntf'),
            sender_id: uid,
            recipient_id: provider.ownerUid,
            recipient_role: 'provider',
            type: 'message',
            title: `Message from ${userAccount.displayName}`.slice(0, 140),
            body: text.slice(0, 140),
            read: false,
            related_conversation_id: existingConv.id,
            created_at: nowIso,
            updated_at: nowIso,
          });
          void refreshConversations();
        }
        return existingConv.id;
      }

      const firstText = (
        initialPrompt?.trim() ||
        `Hello ${provider.displayName.split(' ')[0]}, I'd love to connect on cherry.`
      ).slice(0, 1200);
      const primaryPhoto = getPrimaryPhoto(provider);
      const nowIso = new Date().toISOString();

      const conversationPayload = {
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

      let { error: convErr } = await sb.from('conversations').insert(conversationPayload);
      if (
        convErr &&
        (/client_photo/i.test(convErr.message) || convErr.code === 'PGRST204' || convErr.code === '42703')
      ) {
        // Existing Supabase projects may not have applied the optional client_photo migration yet.
        const { client_photo: _clientPhoto, ...legacyPayload } = conversationPayload;
        const retry = await sb.from('conversations').insert(legacyPayload);
        convErr = retry.error;
      }

      if (convErr) {
        console.error('Could not create conversation:', convErr);
        pushToast({
          title: 'Could not open chat',
          description: convErr.message || 'Check that your account and this companion are available, then try again.',
          variant: 'warning',
        });
        return null;
      }

      const { error: firstMessageError } = await sb.from('messages').insert({
        id: generateId('msg'),
        conversation_id: convId,
        sender_id: uid,
        sender_role: 'client',
        message_type: 'text',
        text: firstText,
        read: false,
        created_at: nowIso,
      });

      if (firstMessageError) {
        console.error('Could not create the opening chat message:', firstMessageError);
        pushToast({
          title: 'Chat started, but the greeting did not send',
          description: firstMessageError.message || 'Open the chat and send your message again.',
          variant: 'warning',
        });
      }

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
      if (!uid || !conv || !cleaned || conv.isBlocked) return;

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
        setActiveMessages((prev) => prev.filter((m) => m.id !== msgId));
        setConversations((prev) =>
          prev
            .map((c) => (c.id === conversationId ? prevConvSnapshot : c))
            .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
        );
        pushToast({
          title: 'Message could not be sent',
          description: 'Please check your connection and try again.',
          variant: 'warning',
        });
        throw new Error(msgErr.message);
      }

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
    async (conversationId: string, file: File, mediaType: 'image' | 'video_note') => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((item) => item.id === conversationId);
      if (!uid || !conv || conv.isBlocked) {
        throw new Error('This conversation is unavailable.');
      }

      const isSenderProvider = conv.providerOwnerUid === uid && activeRole === 'provider';
      const senderRole = isSenderProvider ? 'provider' : 'client';
      const recipientId = isSenderProvider ? conv.clientId : conv.providerOwnerUid;
      const recipientRole = isSenderProvider ? 'client' : 'provider';
      const messageId = generateId('msg');
      const mediaId = generateId('med');
      const label = mediaType === 'image' ? 'Photo' : 'Video';
      const nowIso = new Date().toISOString();

      const { attachmentPath, contentType: uploadedContentType } =
        await uploadChatMediaAttachment({
          conversationId,
          senderId: uid,
          mediaId,
          file,
          mediaType,
        });

      const { error: msgErr } = await sb.from('messages').insert({
        id: messageId,
        conversation_id: conversationId,
        sender_id: uid,
        sender_role: senderRole,
        message_type: mediaType,
        attachment_path: attachmentPath,
        attachment_content_type: uploadedContentType,
        text: label,
        read: false,
        created_at: nowIso,
      });
      if (msgErr) throw new Error(msgErr.message);

      await sb
        .from('conversations')
        .update({
          last_message_text: label,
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
        body: label,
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
      if (!uid || !conv || conv.isBlocked || conv.providerOwnerUid !== uid) return null;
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
        body: `KSh ${amountKes.toLocaleString()} — ${description}. Held safely in Cherry escrow until service completion.`,
        read: false,
        related_conversation_id: conv.id,
        related_booking_id: input.bookingId ?? null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshPaymentRequests();
      void refreshActiveMessages();
      void refreshConversations();

      pushToast({
        title: 'Payment request sent',
        description: `KSh ${amountKes.toLocaleString()} request posted in chat.`,
        variant: 'success',
      });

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

  const declinePaymentRequest = useCallback(
    async (paymentRequestId: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!uid || !pr || pr.clientId !== uid || pr.status !== 'requested') return;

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
        pushToast({
          title: 'Could not decline payment request',
          description: error.message,
          variant: 'warning',
        });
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
        await sb
          .from('conversations')
          .update({
            last_message_text: text.slice(0, 600),
            last_message_sender_id: uid,
            unread_by_provider: conv.unreadByProvider + 1,
            updated_at: nowIso,
          })
          .eq('id', conv.id);
      }

      await sb.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: uid,
        recipient_id: pr.providerOwnerUid,
        recipient_role: 'provider',
        type: 'payment',
        title: 'Payment request declined',
        body: `${pr.clientName} declined the KSh ${pr.amountKes.toLocaleString()} request.`,
        read: false,
        related_conversation_id: pr.conversationId,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshPaymentRequests();
      void refreshActiveMessages();
      void refreshConversations();
      pushToast({ title: 'Payment request declined', variant: 'info' });
    },
    [sb, firebaseUser?.uid, paymentRequests, conversations, activeConversationId, pushToast, refreshPaymentRequests, refreshActiveMessages, refreshConversations]
  );

  const releaseEscrowPayment = useCallback(
    async (paymentRequestId: string): Promise<boolean> => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!uid || !pr || pr.status !== 'held_in_escrow') return false;
      const isAdminCaller = isSystemAdmin && adminViewActive;
      if (pr.clientId !== uid && !isAdminCaller) {
        pushToast({
          title: 'Client or Admin confirmation required',
          description: 'Only the client or a trust & safety admin can release funds held in Cherry escrow.',
          variant: 'warning',
        });
        return false;
      }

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
        pushToast({
          title: 'Could not release escrow',
          description: error.message,
          variant: 'warning',
        });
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
        await sb
          .from('conversations')
          .update({
            last_message_text: text.slice(0, 600),
            last_message_sender_id: uid,
            unread_by_provider: conv.unreadByProvider + 1,
            updated_at: nowIso,
          })
          .eq('id', conv.id);
      }

      await sb.from('notifications').insert({
        id: generateId('ntf'),
        sender_id: uid,
        recipient_id: pr.providerOwnerUid,
        recipient_role: 'provider',
        type: 'payment',
        title: 'Escrow funds released',
        body: `${pr.clientName} released KSh ${pr.providerPayoutKes.toLocaleString()} net payout for "${pr.description}".`,
        read: false,
        related_conversation_id: pr.conversationId,
        related_booking_id: pr.bookingId ?? null,
        created_at: nowIso,
        updated_at: nowIso,
      });

      void refreshPaymentRequests();
      void refreshBookings();
      void refreshActiveMessages();
      void refreshConversations();

      pushToast({
        title: 'Escrow released',
        description: `KSh ${pr.providerPayoutKes.toLocaleString()} released to ${pr.providerName}.`,
        variant: 'success',
      });
      return true;
    },
    [
      sb,
      firebaseUser?.uid,
      paymentRequests,
      conversations,
      bookings,
      isSystemAdmin,
      adminViewActive,
      pushToast,
      refreshPaymentRequests,
      refreshBookings,
      refreshActiveMessages,
      refreshConversations,
    ]
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      const cooldownUntil = markingReadCooldownRef.current[conversationId] ?? 0;
      if (!uid || !conv || markingReadRef.current[conversationId] || Date.now() < cooldownUntil) {
        return;
      }

      const isProvSide = conv.providerOwnerUid === uid && activeRole === 'provider';
      const needsConvReset = isProvSide ? conv.unreadByProvider > 0 : conv.unreadByClient > 0;
      const unreadIncoming = activeMessages.filter(
        (m) =>
          m.conversationId === conversationId &&
          m.senderId !== uid &&
          m.senderRole !== 'system' &&
          !m.read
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
          const ids = unreadIncoming.slice(0, 100).map((m) => m.id);
          await sb.from('messages').update({ read: true }).in('id', ids);
        }
      } catch {
        markingReadCooldownRef.current[conversationId] = Date.now() + 15000;
      } finally {
        markingReadRef.current[conversationId] = false;
      }
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeMessages]
  );

  const toggleBlockConversation = useCallback(
    async (conversationId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const actingRole = activeRole === 'provider' ? 'provider' : 'client';
      const canUnblock = conv.isBlocked && conv.blockedBy === actingRole;
      if (conv.isBlocked && !canUnblock) {
        pushToast({
          title: 'This account blocked the conversation',
          description: 'Only the person who blocked it can unblock it.',
          variant: 'warning',
        });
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
      if (!uid) return { ok: false, error: 'Please sign in to manage your chats.' };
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
      if (activeConversationId === conversationId) {
        setActiveMessages([]);
      }
      pushToast({ title: 'Chat cleared', description: 'Messages were removed from your view.', variant: 'info' });
      return { ok: true };
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeConversationId, pushToast]
  );

  const deleteConversation = useCallback(
    async (conversationId: string): Promise<{ ok: boolean; error?: string }> => {
      const uid = firebaseUser?.uid;
      if (!uid) return { ok: false, error: 'Please sign in to manage your chats.' };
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
      if (activeConversationId === conversationId) {
        setActiveConversationId(null);
        setActiveMessages([]);
        setMobileChatOpen(false);
      }
      pushToast({ title: 'Chat deleted', description: 'The conversation was removed from your list.', variant: 'info' });
      return { ok: true };
    },
    [sb, firebaseUser?.uid, conversations, activeRole, activeConversationId, pushToast]
  );

  const unblockAccount = useCallback(
    async (targetId: string) => {
      if (!firebaseUser?.uid || !userAccount) return;
      const next = userAccount.blockedIds.filter((id) => id !== targetId);
      await updateClientProfile({ blockedIds: next });
    },
    [firebaseUser?.uid, userAccount, updateClientProfile]
  );

  // Notifications
  const markNotificationRead = useCallback(
    async (notificationId: string) => {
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
    const unread = notifications.filter((n) => !n.read);
    if (!unread.length) return;
    const ids = unread.slice(0, 40).map((n) => n.id);
    const { error } = await sb
      .from('notifications')
      .update({ read: true, updated_at: new Date().toISOString() })
      .in('id', ids);
    if (!error) {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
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
      if (!uid || !userAccount) {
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

      // Duplicate check: same reporter + target + reason still active within the last 24h
      const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: existingRows } = await sb
        .from('reports')
        .select('id, status, created_at')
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

      const reportId = generateId('rpt');
      const nowIso = new Date().toISOString();
      const { error } = await sb.from('reports').insert({
        id: reportId,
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
      if (!prov || !isSystemAdmin || !adminViewActive) {
        pushToast({ title: 'Admin access required', description: 'Only an admin can review companion verification.', variant: 'error' });
        return;
      }

      const nowIso = new Date().toISOString();
      const { error: updateError } = await sb
        .from('providers')
        .update({ verification_status: status, updated_at: nowIso })
        .eq('id', providerId);

      if (updateError) {
        console.error('Could not update companion verification:', updateError);
        pushToast({
          title: 'Verification update failed',
          description: updateError.message || 'Supabase rejected the update. Check the admin role and row level security policies.',
          variant: 'error',
        });
        return;
      }

      // Supabase can return an empty update response when RLS filters the row without an error.
      // Read the row back before showing approval as successful.
      const { data: savedRow, error: readError } = await sb
        .from('providers')
        .select('verification_status')
        .eq('id', providerId)
        .maybeSingle();
      if (readError || savedRow?.verification_status !== status) {
        const reason = readError?.message || 'No matching row was updated. Confirm this admin account is listed in public.admins and the providers_update_owner_or_admin policy is installed.';
        console.error('Companion verification was not confirmed:', reason);
        pushToast({ title: 'Approval was not saved', description: reason, variant: 'error' });
        return;
      }

      setProviders((prev) => prev.map((p) => (p.id === providerId ? { ...p, verificationStatus: status } : p)));
      void logAdminAudit('provider_verification_updated', 'provider', providerId, `Set ${prov.displayName} verification to ${status}`);
      pushToast({
        title: status === 'verified' ? `${prov.displayName} approved` : `Verification ${status}`,
        description: status === 'verified' ? 'The blue verified badge is now active across the app.' : `The companion can be reviewed again from the verification queue.`,
        variant: 'success',
      });

      if (uid && prov.ownerUid && prov.ownerUid !== uid) {
        const { error: notificationError } = await sb.from('notifications').insert({
          id: generateId('ntf'),
          sender_id: uid,
          recipient_id: prov.ownerUid,
          recipient_role: 'provider',
          type: 'verification',
          title: `Verification status: ${status}`,
          body:
            status === 'verified'
              ? 'Congratulations! Your Cherry companion profile now carries a verified badge.'
              : `Your verification review was updated to ${status}.`,
          read: false,
          created_at: nowIso,
          updated_at: nowIso,
        });
        if (notificationError) console.warn('Verification saved, but companion notification failed:', notificationError);
      }
    },
    [sb, firebaseUser?.uid, providers, isSystemAdmin, adminViewActive, pushToast, logAdminAudit]
  );

  const adminToggleProviderFeatured = useCallback(
    async (providerId: string) => {
      const prov = providers.find((p) => p.id === providerId);
      if (!prov) return;
      const nextFeatured = !prov.isFeatured;
      setProviders((prev) =>
        prev.map((p) => (p.id === providerId ? { ...p, isFeatured: nextFeatured } : p))
      );
      const { error } = await sb
        .from('providers')
        .update({ is_featured: nextFeatured, updated_at: new Date().toISOString() })
        .eq('id', providerId);
      if (!error) {
        void logAdminAudit('provider_featured_toggled', 'provider', providerId, `${nextFeatured ? 'Featured' : 'Unfeatured'} ${prov.displayName}`);
        pushToast({
          title: nextFeatured ? 'Companion featured' : 'Removed from featured',
          variant: 'info',
        });
      }
    },
    [sb, providers, pushToast, logAdminAudit]
  );

  const adminSetAccountStatus = useCallback(
    async (type: 'client' | 'provider', id: string, status: AccountStatus) => {
      const table = type === 'provider' ? 'providers' : 'users';
      const { error } = await sb
        .from(table)
        .update({ account_status: status, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) {
        pushToast({ title: 'Account status update failed', description: error.message, variant: 'error' });
        return;
      }
      if (type === 'provider') {
        const { error: userSyncError } = await sb.from('users')
          .update({ account_status: status, updated_at: new Date().toISOString() })
          .eq('id', id);
        if (userSyncError) {
          pushToast({ title: 'Account status partially updated', description: `Companion status changed, but the base account status could not sync: ${userSyncError.message}`, variant: 'warning' });
        }
        setProviders((prev) =>
          prev.map((p) => (p.id === id ? { ...p, accountStatus: status } : p))
        );
        setUserAccount((prev) => prev?.uid === id ? { ...prev, accountStatus: status } : prev);
        setAllUsers((prev) => prev.map((u) => (u.uid === id ? { ...u, accountStatus: status } : u)));
      } else {
        setUserAccount((prev) => prev?.uid === id ? { ...prev, accountStatus: status } : prev);
        setAllUsers((prev) =>
          prev.map((u) => (u.id === id ? { ...u, accountStatus: status } : u))
        );
      }
      void logAdminAudit(
        'account_status_updated',
        type === 'provider' ? 'provider' : 'user',
        id,
        `Set ${type} account ${id} status to ${status}`
      );
      pushToast({
        title: `Account ${status}`,
        variant: status === 'suspended' ? 'warning' : 'success',
      });
    },
    [sb, pushToast, logAdminAudit]
  );

  const adminListAccounts = useCallback(async (): Promise<AdminAccount[]> => {
    if (!isSystemAdmin || !adminViewActive) return [];
    const { data, error } = await sb.from('admins').select('user_id, email, role').order('email');
    if (error) {
      pushToast({ title: 'Could not load administrators', description: error.message, variant: 'error' });
      return [];
    }
    return (data || []).map((row) => ({
      userId: String(row.user_id),
      email: String(row.email),
      role: String(row.role || 'admin'),
    }));
  }, [sb, isSystemAdmin, adminViewActive, pushToast]);

  const adminAddUserAsAdmin = useCallback(async (email: string): Promise<boolean> => {
    if (!isSystemAdmin || !adminViewActive) {
      pushToast({ title: 'Admin access required', description: 'Only an existing admin can grant admin access.', variant: 'error' });
      return false;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return false;

    const { data: userRow, error: userError } = await sb
      .from('users')
      .select('id, email, display_name')
      .ilike('email', normalizedEmail)
      .maybeSingle();
    if (userError || !userRow) {
      pushToast({
        title: 'Account not found',
        description: userError?.message || 'They need to sign in and finish creating their Cherry account before you can grant admin access.',
        variant: 'error',
      });
      return false;
    }

    const { error: grantError } = await sb.from('admins').upsert({
      user_id: userRow.id,
      email: normalizedEmail,
      role: 'admin',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' });
    if (grantError) {
      pushToast({ title: 'Could not add administrator', description: grantError.message, variant: 'error' });
      return false;
    }

    const { data: adminRow, error: confirmError } = await sb
      .from('admins')
      .select('user_id')
      .eq('user_id', userRow.id)
      .maybeSingle();
    if (confirmError || !adminRow) {
      pushToast({
        title: 'Admin access was not confirmed',
        description: confirmError?.message || 'Supabase did not return the new admin record. Check the admins_manage policy.',
        variant: 'error',
      });
      return false;
    }

    pushToast({
      title: 'Administrator added',
      description: `${normalizedEmail} can access the admin console the next time they sign in.`,
      variant: 'success',
    });
    return true;
  }, [sb, isSystemAdmin, adminViewActive, pushToast]);

  const adminUpdateReport = useCallback(
    async (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => {
      const report = reports.find((r) => r.id === reportId);
      const patch: Record<string, unknown> = {
        status,
        updated_at: new Date().toISOString(),
      };
      if (typeof resolutionNote === 'string') patch.resolution_note = resolutionNote.trim().slice(0, 500);
      const { error } = await sb.from('reports').update(patch).eq('id', reportId);
      if (error) {
        pushToast({ title: 'Could not update report', description: error.message, variant: 'error' });
        return;
      }
      const label =
        status === 'open' ? 'Pending' : status === 'reviewing' ? 'Under Review' : status === 'resolved' ? 'Resolved' : 'Dismissed';
      void logAdminAudit(
        'report_status_updated',
        'report',
        reportId,
        `Marked report on ${report?.targetName || reportId} as ${label}${resolutionNote?.trim() ? ` — Note: ${resolutionNote.trim().slice(0, 180)}` : ''}`
      );
      void refreshReports();
      pushToast({ title: `Report marked ${label}`, variant: 'success' });
    },
    [sb, reports, pushToast, refreshReports, logAdminAudit]
  );

  const submitSuspensionAppeal = useCallback(async (message: string, contactInfo = '') => {
    const uid = firebaseUser?.uid;
    const trimmedMessage = message.trim().slice(0, 3000);
    if (!uid || !userAccount) return { ok: false, error: 'Your account details are still loading. Refresh and try again.' };
    if (trimmedMessage.length < 20) return { ok: false, error: 'Please write at least 20 characters.' };
    const { error } = await sb.from('suspension_appeals').insert({
      user_id: uid,
      display_name: userAccount.displayName,
      email: userAccount.email || firebaseUser.email || '',
      contact_info: contactInfo.trim().slice(0, 200),
      role: userAccount.role,
      message: trimmedMessage,
    });
    if (error) {
      const friendlyError = error.code === '23505'
        ? 'An appeal has already been submitted for this account. Please wait for the admin review.'
        : error.code === '42P01' || error.code === 'PGRST205'
        ? 'The appeal database has not been set up. Ask the administrator to run the suspension appeals migration in Supabase.'
        : error.code === '42501'
        ? 'Supabase denied the appeal submission. Check the suspension appeal insert policy.'
        : error.message;
      pushToast({
        title: 'Appeal could not be sent',
        description: friendlyError,
        variant: 'error',
      });
      return { ok: false, error: friendlyError };
    }
    await refreshSuspensionAppeals();
    return { ok: true };
  }, [sb, firebaseUser?.uid, firebaseUser?.email, userAccount, pushToast, refreshSuspensionAppeals]);

  const adminUpdateSuspensionAppeal = useCallback(async (
    appealId: string,
    status: SuspensionAppealStatus,
    adminResponse: string
  ) => {
    if (!isSystemAdmin || !adminViewActive) return;
    const { error } = await sb.from('suspension_appeals').update({
      status,
      admin_response: adminResponse.trim().slice(0, 2000),
      updated_at: new Date().toISOString(),
    }).eq('id', appealId);
    if (error) {
      pushToast({ title: 'Appeal update failed', description: error.message, variant: 'error' });
      return;
    }
    await refreshSuspensionAppeals();
    void logAdminAudit('appeal_status_updated', 'appeal', appealId, `Updated appeal ${appealId} to ${status}`);
    pushToast({ title: 'Appeal review saved', variant: 'success' });
  }, [sb, isSystemAdmin, adminViewActive, refreshSuspensionAppeals, pushToast, logAdminAudit]);

  const adminDeleteReport = useCallback(
    async (reportId: string) => {
      const report = reports.find((r) => r.id === reportId);
      const { error } = await sb.from('reports').delete().eq('id', reportId);
      if (error) {
        pushToast({ title: 'Could not remove report', description: error.message, variant: 'error' });
        return;
      }
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      void logAdminAudit(
        'report_deleted',
        'report',
        reportId,
        `Deleted report against ${report?.targetName || reportId} (${report?.reason || 'no reason'})`
      );
      pushToast({ title: 'Report removed', variant: 'info' });
    },
    [sb, reports, pushToast, logAdminAudit]
  );

  const payEscrowPaymentRequestWithStk = useCallback(
    async (paymentRequestId: string, phoneNumber: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      if (!uid || !pr || pr.clientId !== uid || pr.status !== 'requested') {
        return { success: false, transactionId: '', message: 'Invalid payment request.' };
      }

      pushToast({
        title: 'Initiating M-Pesa STK Push...',
        description: `Sending payment prompt of KSh ${pr.amountKes.toLocaleString()} to ${phoneNumber}`,
        variant: 'info',
      });

      const stkRes = await requestMpesaStkPush({
        phoneNumber,
        amountKes: pr.amountKes,
        accountReference: `CHERRY-${pr.id.slice(0, 10)}`,
        transactionDesc: `Cherry Escrow Payment for ${pr.description}`,
        paymentRequestId: pr.id,
      });

      const nowIso = new Date().toISOString();
      const txId = stkRes.transactionId || generateId('tx');

      if (!stkRes.recordedByServer) {
        await sb.from('payment_transactions').upsert(
          {
            id: txId,
            payment_request_id: pr.id,
            user_id: uid,
            transaction_type: 'stk_push',
            phone_number: phoneNumber,
            amount_kes: pr.amountKes,
            status: stkRes.success ? 'pending' : 'failed',
            gifted_transaction_id: stkRes.checkoutRequestId || stkRes.transactionId || null,
            mpesa_receipt_number: stkRes.mpesaReceiptNumber || null,
            error_message: stkRes.success ? null : stkRes.message,
            created_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
      }

      if (!stkRes.success) {
        pushToast({ title: 'M-Pesa STK Push Failed', description: stkRes.message, variant: 'warning' });
        return { success: false, transactionId: txId, message: stkRes.message };
      }

      pushToast({
        title: 'Prompt sent',
        description: `Waiting for the user to confirm KSh ${pr.amountKes.toLocaleString()}.`,
        variant: 'info',
      });

      return {
        success: true,
        transactionId: txId,
        message: stkRes.message || 'Waiting for the user...',
        pending: true,
      };
    },
    [firebaseUser?.uid, paymentRequests, pushToast, sb]
  );

  const payBookingWithStk = useCallback(
    async (bookingId: string, phoneNumber: string) => {
      const uid = firebaseUser?.uid;
      const bk = bookings.find((b) => b.id === bookingId);
      if (!uid || !bk || bk.clientId !== uid) {
        return { success: false, transactionId: '', message: 'Booking not found.' };
      }

      pushToast({
        title: 'Initiating M-Pesa STK Push...',
        description: `Sending payment prompt of KSh ${bk.totalAmountKes.toLocaleString()} to ${phoneNumber}`,
        variant: 'info',
      });

      const stkRes = await requestMpesaStkPush({
        phoneNumber,
        amountKes: bk.totalAmountKes,
        accountReference: `CHERRY-${bk.referenceCode}`,
        transactionDesc: `Cherry Booking Payment for ${bk.serviceTitle}`,
        bookingId: bk.id,
      });

      const nowIso = new Date().toISOString();
      const txId = stkRes.transactionId || generateId('tx');

      if (!stkRes.recordedByServer) {
        await sb.from('payment_transactions').upsert(
          {
            id: txId,
            booking_id: bk.id,
            user_id: uid,
            transaction_type: 'stk_push',
            phone_number: phoneNumber,
            amount_kes: bk.totalAmountKes,
            status: stkRes.success ? 'pending' : 'failed',
            gifted_transaction_id: stkRes.checkoutRequestId || stkRes.transactionId || null,
            error_message: stkRes.success ? null : stkRes.message,
            created_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
      }

      if (!stkRes.success) {
        pushToast({ title: 'M-Pesa STK Push Failed', description: stkRes.message, variant: 'warning' });
        return { success: false, transactionId: txId, message: stkRes.message };
      }

      pushToast({
        title: 'Prompt sent',
        description: `Waiting for the user to confirm KSh ${bk.totalAmountKes.toLocaleString()}.`,
        variant: 'info',
      });

      return {
        success: true,
        transactionId: txId,
        message: stkRes.message || 'Waiting for the user...',
        pending: true,
      };
    },
    [firebaseUser?.uid, bookings, pushToast, sb]
  );

  const verifyMpesaStkTransaction = useCallback(
    async (transactionId: string) => {
      const res = await verifyMpesaPayment(transactionId);
      if (res.status === 'completed') {
        void refreshPaymentRequests();
        void refreshBookings();
        void refreshActiveMessages();
        void refreshConversations();
        void refreshPaymentTransactions();
      } else if (res.status === 'cancelled' || res.status === 'failed') {
        void refreshPaymentTransactions();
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
    [refreshPaymentRequests, refreshBookings, refreshActiveMessages, refreshConversations, refreshPaymentTransactions]
  );

  const saveProviderPayoutAccount = useCallback(
    async (mpesaPhone: string, accountName: string) => {
      const uid = firebaseUser?.uid;
      if (!uid || activeRole !== 'provider' || !activeProvider) return;

      const nowIso = new Date().toISOString();
      const payload = {
        id: payoutAccount?.id || generateId('po_acc'),
        provider_id: activeProvider.id,
        user_id: uid,
        mpesa_phone: mpesaPhone,
        account_name: accountName,
        verified: true,
        updated_at: nowIso,
      };

      const wasComplete = calculateProfileCompletion(activeProvider, { payoutAccount }).isComplete;
      const simPayout: ProviderPayoutAccount = {
        id: payload.id,
        providerId: activeProvider.id,
        userId: uid,
        mpesaPhone,
        accountName,
        verified: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const nowComplete = calculateProfileCompletion(activeProvider, { payoutAccount: simPayout }).isComplete;

      const { error } = await sb.from('provider_payout_accounts').upsert(payload);
      if (error) {
        pushToast({ title: 'Could not save payout account', description: error.message, variant: 'error' });
        return;
      }

      await refreshPayoutAccount();
      void refreshProviders();
      pushToast({ title: 'Payout account saved & verified', variant: 'success' });
      if (!wasComplete && nowComplete) {
        pushToast({
          title: 'Profile 100% complete',
          description: 'Your profile is complete and your account is eligible to be visible to clients.',
          variant: 'success',
        });
      }
    },
    [firebaseUser?.uid, activeRole, activeProvider, payoutAccount, sb, pushToast, refreshPayoutAccount, refreshProviders]
  );

  const requestProviderPayoutWithMpesa = useCallback(
    async (amountKes: number, phoneNumber: string) => {
      const uid = firebaseUser?.uid;
      if (!uid || activeRole !== 'provider' || !activeProvider) {
        return { success: false, message: 'Unauthorized provider payout request.' };
      }

      pushToast({ title: 'Processing M-Pesa Payout...', description: `Sending KSh ${amountKes.toLocaleString()} to ${phoneNumber}`, variant: 'info' });

      const payoutRes = await requestProviderPayout({
        phoneNumber,
        amountKes,
        recipientName: activeProvider.displayName,
        reference: `CHERRY_PAYOUT_${activeProvider.id.slice(0, 8)}`,
      });

      const nowIso = new Date().toISOString();
      await sb.from('payment_transactions').insert({
        id: generateId('tx_po'),
        user_id: uid,
        transaction_type: 'payout',
        phone_number: phoneNumber,
        amount_kes: amountKes,
        status: payoutRes.success ? 'completed' : 'failed',
        gifted_transaction_id: payoutRes.payoutId,
        mpesa_receipt_number: payoutRes.mpesaReceiptNumber,
        error_message: payoutRes.success ? null : payoutRes.message,
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (!payoutRes.success) {
        pushToast({ title: 'Payout Failed', description: payoutRes.message, variant: 'error' });
        return { success: false, message: payoutRes.message };
      }

      void refreshPaymentTransactions();
      pushToast({ title: 'Payout Sent Successfully', description: payoutRes.message, variant: 'success' });
      return { success: true, message: payoutRes.message };
    },
    [firebaseUser?.uid, activeRole, activeProvider, sb, pushToast, refreshPaymentTransactions]
  );

  const submitPaymentDispute = useCallback(
    async (input: { bookingId?: string; paymentRequestId?: string; reason: string; details: string }) => {
      const uid = firebaseUser?.uid;
      if (!uid || !userAccount) return;

      const nowIso = new Date().toISOString();
      const { error } = await sb.from('payment_disputes').insert({
        id: generateId('disp'),
        booking_id: input.bookingId || null,
        payment_request_id: input.paymentRequestId || null,
        opened_by_id: uid,
        opened_by_role: userAccount.role,
        reason: input.reason,
        details: input.details,
        status: 'open',
        created_at: nowIso,
        updated_at: nowIso,
      });

      if (error) {
        pushToast({ title: 'Could not submit dispute', description: error.message, variant: 'error' });
        return;
      }

      void refreshPaymentDisputes();
      pushToast({ title: 'Dispute submitted', description: 'Our Trust & Safety team is reviewing your case.', variant: 'success' });
    },
    [firebaseUser?.uid, userAccount, sb, pushToast, refreshPaymentDisputes]
  );

  const resolvePaymentDisputeByAdmin = useCallback(
    async (disputeId: string, action: 'refund' | 'release' | 'dismiss', adminNotes?: string) => {
      if (!isSystemAdmin || !adminViewActive) return;

      const nowIso = new Date().toISOString();
      const nextStatus =
        action === 'refund' ? 'refunded_to_client' : action === 'release' ? 'released_to_provider' : 'dismissed';

      const { error } = await sb.from('payment_disputes').update({
        status: nextStatus,
        admin_notes: adminNotes || null,
        resolution_actor_id: firebaseUser?.uid,
        resolved_at: nowIso,
        updated_at: nowIso,
      }).eq('id', disputeId);

      if (error) {
        pushToast({ title: 'Could not resolve dispute', description: error.message, variant: 'error' });
        return;
      }

      void refreshPaymentDisputes();
      pushToast({ title: `Dispute resolved (${action})`, variant: 'success' });
    },
    [isSystemAdmin, adminViewActive, firebaseUser?.uid, sb, pushToast, refreshPaymentDisputes]
  );

  const value: CherryContextValue = {
    authReady,
    firebaseUser,
    needsOnboarding,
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
    paymentRequests,
    paymentTransactions,
    paymentDisputes,
    payoutAccount,
    notifications,
    swipes,
    reports,
    adminAuditLogs,
    suspensionAppeals,
    providerReviews,
    mySubmittedReviews,
    refreshAllFeeds,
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
    liveNotificationBanner,
    dismissLiveNotificationBanner,
    pendingCallAccept,
    setPendingCallAccept,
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
    signInWithGoogle,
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
    requestChatPayment,
    payEscrowPaymentRequest,
    declinePaymentRequest,
    releaseEscrowPayment,
    payEscrowPaymentRequestWithStk,
    payBookingWithStk,
    verifyMpesaStkTransaction,
    requestProviderPayoutWithMpesa,
    saveProviderPayoutAccount,
    submitPaymentDispute,
    resolvePaymentDisputeByAdmin,
    markConversationRead,
    clearConversation,
    deleteConversation,
    toggleBlockConversation,
    unblockAccount,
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
    submitSuspensionAppeal,
    adminUpdateSuspensionAppeal,
  };

  return <CherryContext.Provider value={value}>{children}</CherryContext.Provider>;
}
