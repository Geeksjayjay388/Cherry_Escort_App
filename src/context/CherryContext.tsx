import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AccountStatus,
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
  ToastItem,
  UserRole,
  VerificationStatus,
} from '../types';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  NAIROBI_CENTER,
  NAIROBI_HUB_COORDS,
  buildDemoNairobiProviders,
} from '../services/seedData';
import {
  calculateDistanceKm,
  generateId,
  generateRefCode,
  getPrimaryPhoto,
} from '../utils/format';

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

interface CherryContextValue {
  // Auth & Lifecycle
  authReady: boolean;
  firebaseUser: User | null;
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
  allUsers: ClientProfile[];
  bookings: Booking[];
  conversations: Conversation[];
  activeMessages: Message[];
  paymentRequests: PaymentRequest[];
  notifications: AppNotification[];
  swipes: SwipeRecord[];
  reports: SafetyReport[];
  providerReviews: ProviderReview[];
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
  exploreSearchQuery: string;
  exploreCategoryFilter: string;
  bookingModalProviderId: string | null;
  reportTarget: ReportTarget | null;
  emergencyModalOpen: boolean;
  liveNotificationBanner: AppNotification | null;
  dismissLiveNotificationBanner: () => void;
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
  setExploreSearchQuery: (q: string) => void;
  setExploreCategoryFilter: (cat: string) => void;
  setActiveConversationId: (id: string | null) => void;
  openBookingModal: (providerId: string) => void;
  closeBookingModal: () => void;
  openReportModal: (target: ReportTarget) => void;
  closeReportModal: () => void;
  setEmergencyModalOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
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
  seedNairobiSampleData: () => Promise<void>;
  // Client actions
  toggleSaveProvider: (providerId: string) => Promise<void>;
  viewProviderProfile: (providerId: string) => void;
  recordSwipe: (providerId: string, direction: 'left' | 'right') => Promise<void>;
  updateClientProfile: (patch: Partial<ClientProfile>) => Promise<void>;
  submitBookingRequest: (input: CreateBookingInput) => Promise<Booking | null>;
  cancelBooking: (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => Promise<void>;
  toggleLocationConsent: (bookingId: string, party: 'client' | 'provider') => Promise<void>;
  submitReview: (bookingId: string, rating: number, comment: string) => Promise<void>;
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
  releaseEscrowPayment: (paymentRequestId: string) => Promise<void>;
  markConversationRead: (conversationId: string) => Promise<void>;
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
  }) => Promise<void>;
  adminSetProviderVerification: (providerId: string, status: VerificationStatus) => Promise<void>;
  adminToggleProviderFeatured: (providerId: string) => Promise<void>;
  adminSetAccountStatus: (type: 'client' | 'provider', id: string, status: AccountStatus) => Promise<void>;
  adminUpdateReport: (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => Promise<void>;
}

const CherryContext = createContext<CherryContextValue | null>(null);

function tsToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function CherryProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<ClientProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  const [adminViewActive, setAdminViewActive] = useState(false);

  const [currency, setCurrencyState] = useState<CurrencyCode>('KES');
  const [selectedLocation, setSelectedLocation] = useState<string>('All Nairobi');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('Nairobi');

  const [providers, setProviders] = useState<ProviderProfile[]>([]);
  const [allUsers, setAllUsers] = useState<ClientProfile[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [swipes, setSwipes] = useState<SwipeRecord[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [providerReviews, setProviderReviews] = useState<ProviderReview[]>([]);

  const [clientRoute, setClientRoute] = useState<ClientRoute>('home');
  const [providerRoute, setProviderRoute] = useState<ProviderRoute>('dashboard');
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('overview');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreCategoryFilter, setExploreCategoryFilter] = useState('All');
  const [bookingModalProviderId, setBookingModalProviderId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [liveNotificationBanner, setLiveNotificationBanner] = useState<AppNotification | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const initialNotifBootedRef = useRef(false);
  const seenNotifIdsRef = useRef<Record<string, boolean>>({});
  const seededOnceRef = useRef(false);
  const markingReadRef = useRef<Record<string, boolean>>({});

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

  // Active role derivation
  const activeRole: UserRole = useMemo(() => {
    if (isSystemAdmin && adminViewActive) return 'admin';
    return userAccount?.role ?? 'client';
  }, [isSystemAdmin, adminViewActive, userAccount?.role]);

  // One-time Nairobi demo seeding guarded by /meta/seed_nairobi_v1 sentinel
  const seedNairobiSampleData = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const sentinelRef = doc(db, 'meta', 'seed_nairobi_v1');
      const sentinelSnap = await getDoc(sentinelRef);
      if (sentinelSnap.exists()) return;

      const batch = writeBatch(db);
      batch.set(sentinelRef, {
        seededBy: uid,
        version: 1,
        createdAt: serverTimestamp(),
      });

      const demoProviders = buildDemoNairobiProviders(uid);
      for (const p of demoProviders) {
        const ref = doc(db, 'providers', p.id);
        batch.set(ref, {
          ownerUid: p.ownerUid,
          displayName: p.displayName,
          age: p.age,
          headline: p.headline,
          shortBio: p.shortBio,
          fullBio: p.fullBio,
          neighborhood: p.neighborhood,
          city: p.city,
          lat: p.lat,
          lng: p.lng,
          startingPriceKes: p.startingPriceKes,
          rating: p.rating,
          reviewCount: p.reviewCount,
          profileViews: p.profileViews,
          isOnline: p.isOnline,
          availabilityLabel: p.availabilityLabel,
          isFeatured: p.isFeatured,
          isDiscreetPortfolio: Boolean(p.isDiscreetPortfolio),
          isDemoSample: true,
          verificationStatus: p.verificationStatus,
          accountStatus: p.accountStatus,
          joinedDate: p.joinedDate,
          responseTime: p.responseTime,
          languages: p.languages,
          serviceAreas: p.serviceAreas,
          durations: p.durations,
          boundaries: p.boundaries,
          categories: p.categories,
          photos: p.photos,
          services: p.services,
          availability: p.availability,
          cancellationPolicy: p.cancellationPolicy,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      pushToast({
        title: 'Nairobi marketplace ready',
        description: 'Loaded curated Nairobi companions across Westlands, Kilimani, and Karen.',
        variant: 'success',
      });
    } catch (err) {
      // Ignore if another client raced to seed simultaneously
      console.warn('Seed check notice:', err);
    }
  }, [pushToast]);

  // Auth listener & User profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setNeedsOnboarding(false);
        setIsSystemAdmin(false);
        setAdminViewActive(false);
        setProviders([]);
        setBookings([]);
        setConversations([]);
        setNotifications([]);
        setSwipes([]);
        setReports([]);
        setAuthReady(true);
        initialNotifBootedRef.current = false;
        seenNotifIdsRef.current = {};
        return;
      }

      try {
        const isBootAdmin = user.email === 'jacegeeks@gmail.com' && user.emailVerified;
        let adminDocExists = false;
        if (isBootAdmin) {
          adminDocExists = true;
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            adminDocExists = adminSnap.exists();
          } catch {
            adminDocExists = false;
          }
        }
        setIsSystemAdmin(adminDocExists);

        const userSnap = await getDoc(doc(db, 'users', user.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          const profile: ClientProfile = {
            uid: user.uid,
            id: user.uid,
            role: (data.role === 'provider' ? 'provider' : 'client') as 'client' | 'provider',
            displayName: String(data.displayName || user.displayName || 'Cherry Member'),
            email: String(data.email || user.email || ''),
            phone: String(data.phone || ''),
            ageConfirmed: Boolean(data.ageConfirmed),
            avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
            initials: String(data.initials || 'CH'),
            neighborhood: String(data.neighborhood || 'Westlands'),
            city: String(data.city || 'Nairobi, Kenya'),
            bio: String(data.bio || ''),
            memberSince: tsToIso(data.createdAt).slice(0, 7),
            isVerified: Boolean(data.isVerified),
            accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
            preferredCurrency: data.preferredCurrency === 'USD' ? 'USD' : 'KES',
            savedProviderIds: Array.isArray(data.savedProviderIds) ? data.savedProviderIds : [],
            recentlyViewedIds: Array.isArray(data.recentlyViewedIds) ? data.recentlyViewedIds : [],
            blockedIds: Array.isArray(data.blockedIds) ? data.blockedIds : [],
            privacy: data.privacy ?? {
              discreetBillingDescriptor: true,
              hideLastSeen: false,
              requireMutualLocationConsent: true,
              allowProfilePreviewToProviders: true,
            },
            security: data.security ?? {
              twoFactorEnabled: false,
              loginAlerts: true,
              autoLockMinutes: 30,
            },
            trustedContact: data.trustedContact ?? { name: '', phone: '' },
          };
          setUserAccount(profile);
          setCurrencyState(profile.preferredCurrency);
          setNeedsOnboarding(false);

          if (!seededOnceRef.current) {
            seededOnceRef.current = true;
            void seedNairobiSampleData();
          }
        } else {
          setUserAccount(null);
          setNeedsOnboarding(true);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [seedNairobiSampleData]);

  // Live subscription: User doc updates
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    const path = `users/${uid}`;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        const profile: ClientProfile = {
          uid,
          id: uid,
          role: data.role === 'provider' ? 'provider' : 'client',
          displayName: String(data.displayName || 'Cherry Member'),
          email: String(data.email || ''),
          phone: String(data.phone || ''),
          ageConfirmed: Boolean(data.ageConfirmed),
          avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
          initials: String(data.initials || 'CH'),
          neighborhood: String(data.neighborhood || 'Westlands'),
          city: String(data.city || 'Nairobi, Kenya'),
          bio: String(data.bio || ''),
          memberSince: tsToIso(data.createdAt).slice(0, 7),
          isVerified: Boolean(data.isVerified),
          accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
          preferredCurrency: data.preferredCurrency === 'USD' ? 'USD' : 'KES',
          savedProviderIds: Array.isArray(data.savedProviderIds) ? data.savedProviderIds : [],
          recentlyViewedIds: Array.isArray(data.recentlyViewedIds) ? data.recentlyViewedIds : [],
          blockedIds: Array.isArray(data.blockedIds) ? data.blockedIds : [],
          privacy: data.privacy ?? {
            discreetBillingDescriptor: true,
            hideLastSeen: false,
            requireMutualLocationConsent: true,
            allowProfilePreviewToProviders: true,
          },
          security: data.security ?? {
            twoFactorEnabled: false,
            loginAlerts: true,
            autoLockMinutes: 30,
          },
          trustedContact: data.trustedContact ?? { name: '', phone: '' },
        };
        setUserAccount(profile);
        setCurrencyState(profile.preferredCurrency);
      },
      (err) => handleFirestoreError(err, OperationType.GET, path)
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding]);

  // Live subscription: Providers
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const q = isSystemAdmin && adminViewActive
      ? query(collection(db, 'providers'), limit(50))
      : query(collection(db, 'providers'), where('accountStatus', '==', 'active'), limit(50));

    return onSnapshot(
      q,
      (snap) => {
        const list: ProviderProfile[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || ''),
            displayName: String(data.displayName || 'Companion'),
            age: Number(data.age || 24),
            headline: String(data.headline || ''),
            shortBio: String(data.shortBio || ''),
            fullBio: String(data.fullBio || ''),
            neighborhood: String(data.neighborhood || 'Westlands'),
            city: String(data.city || 'Nairobi, Kenya'),
            lat: Number(data.lat ?? NAIROBI_CENTER.lat),
            lng: Number(data.lng ?? NAIROBI_CENTER.lng),
            startingPriceKes: Number(data.startingPriceKes ?? 12000),
            rating: Number(data.rating ?? 5.0),
            reviewCount: Number(data.reviewCount ?? 0),
            profileViews: Number(data.profileViews ?? 0),
            isOnline: Boolean(data.isOnline),
            availabilityLabel: String(data.availabilityLabel || 'Available'),
            isFeatured: Boolean(data.isFeatured),
            isDiscreetPortfolio: Boolean(data.isDiscreetPortfolio),
            isDemoSample: Boolean(data.isDemoSample),
            verificationStatus: data.verificationStatus || 'pending',
            accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
            joinedDate: String(data.joinedDate || 'Dec 2026'),
            responseTime: String(data.responseTime || 'Usually replies quickly'),
            languages: Array.isArray(data.languages) ? data.languages : ['English', 'Swahili'],
            serviceAreas: Array.isArray(data.serviceAreas) ? data.serviceAreas : ['Westlands'],
            durations: Array.isArray(data.durations) ? data.durations : [2, 3, 4],
            boundaries: Array.isArray(data.boundaries) ? data.boundaries : [],
            categories: Array.isArray(data.categories) ? data.categories : ['Fine Dining'],
            photos: Array.isArray(data.photos) ? data.photos : [],
            services: Array.isArray(data.services) ? data.services : [],
            availability: Array.isArray(data.availability) ? data.availability : [],
            cancellationPolicy: String(
              data.cancellationPolicy || 'Free cancellation up to 24 hours prior.'
            ),
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        setProviders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'providers')
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding, isSystemAdmin, adminViewActive]);

  // Live subscription: Bookings (dual-scoped or admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    const mapDoc = (d: { id: string; data: () => Record<string, any> }): Booking => {
      const data = d.data();
      return {
        id: d.id,
        referenceCode: String(data.referenceCode || ''),
        clientId: String(data.clientId || ''),
        clientName: String(data.clientName || ''),
        clientInitials: String(data.clientInitials || 'CH'),
        providerId: String(data.providerId || ''),
        providerOwnerUid: String(data.providerOwnerUid || ''),
        providerName: String(data.providerName || ''),
        providerPhoto: typeof data.providerPhoto === 'string' ? data.providerPhoto : undefined,
        providerNeighborhood: String(data.providerNeighborhood || 'Nairobi'),
        serviceId: String(data.serviceId || ''),
        serviceTitle: String(data.serviceTitle || ''),
        date: String(data.date || ''),
        time: String(data.time || ''),
        durationHours: Number(data.durationHours || 2),
        hourlyRateKes: Number(data.hourlyRateKes || 0),
        subtotalKes: Number(data.subtotalKes || 0),
        platformFeeKes: Number(data.platformFeeKes || 0),
        totalAmountKes: Number(data.totalAmountKes || 0),
        providerPayoutKes: Number(data.providerPayoutKes || 0),
        meetingArrangement: data.meetingArrangement || 'Fine Dining',
        venueNotes: String(data.venueNotes || ''),
        clientNotes: String(data.clientNotes || ''),
        status: data.status || 'pending',
        rejectionReason: data.rejectionReason,
        cancellationReason: data.cancellationReason,
        cancelledBy: data.cancelledBy,
        locationSharing: data.locationSharing ?? { clientConsent: false, providerConsent: false },
        escrowStatus: data.escrowStatus ?? 'unpaid',
        reviewSubmitted: Boolean(data.reviewSubmitted),
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    };

    if (isSystemAdmin && adminViewActive) {
      return onSnapshot(
        query(collection(db, 'bookings'), limit(50)),
        (snap) => {
          const list = snap.docs.map(mapDoc).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setBookings(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
      );
    }

    let clientItems: Booking[] = [];
    let providerItems: Booking[] = [];
    const mergeAndSet = () => {
      const byId: Record<string, Booking> = {};
      for (const b of clientItems) byId[b.id] = b;
      for (const b of providerItems) byId[b.id] = b;
      setBookings(
        Object.values(byId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
    };

    const unsubClient = onSnapshot(
      query(collection(db, 'bookings'), where('clientId', '==', uid), limit(40)),
      (snap) => {
        clientItems = snap.docs.map(mapDoc);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );

    const unsubProv = onSnapshot(
      query(collection(db, 'bookings'), where('providerOwnerUid', '==', uid), limit(40)),
      (snap) => {
        providerItems = snap.docs.map(mapDoc);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bookings')
    );

    return () => {
      unsubClient();
      unsubProv();
    };
  }, [authReady, firebaseUser?.uid, needsOnboarding, isSystemAdmin, adminViewActive]);

  // Live subscription: Conversations
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    const mapConv = (d: { id: string; data: () => Record<string, any> }): Conversation => {
      const data = d.data();
      return {
        id: d.id,
        clientId: String(data.clientId || ''),
        clientName: String(data.clientName || ''),
        clientInitials: String(data.clientInitials || 'CH'),
        providerId: String(data.providerId || ''),
        providerOwnerUid: String(data.providerOwnerUid || ''),
        providerName: String(data.providerName || ''),
        providerPhoto: typeof data.providerPhoto === 'string' ? data.providerPhoto : undefined,
        providerNeighborhood: String(data.providerNeighborhood || 'Nairobi'),
        lastMessageText: String(data.lastMessageText || ''),
        lastMessageSenderId: data.lastMessageSenderId,
        lastMessageAt: tsToIso(data.updatedAt),
        unreadByClient: Number(data.unreadByClient || 0),
        unreadByProvider: Number(data.unreadByProvider || 0),
        isBlocked: Boolean(data.isBlocked),
        blockedBy: data.blockedBy,
      };
    };

    let clientConvs: Conversation[] = [];
    let provConvs: Conversation[] = [];
    const mergeAndSet = () => {
      const byId: Record<string, Conversation> = {};
      for (const c of clientConvs) byId[c.id] = c;
      for (const c of provConvs) byId[c.id] = c;
      setConversations(
        Object.values(byId).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))
      );
    };

    const unsubC = onSnapshot(
      query(collection(db, 'conversations'), where('clientId', '==', uid), limit(30)),
      (snap) => {
        clientConvs = snap.docs.map(mapConv);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    const unsubP = onSnapshot(
      query(collection(db, 'conversations'), where('providerOwnerUid', '==', uid), limit(30)),
      (snap) => {
        provConvs = snap.docs.map(mapConv);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );

    return () => {
      unsubC();
      unsubP();
    };
  }, [authReady, firebaseUser?.uid, needsOnboarding]);

  // Live subscription: Active chat messages
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding || !activeConversationId) {
      setActiveMessages([]);
      return;
    }
    const path = `conversations/${activeConversationId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(100));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const list: Message[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            conversationId: activeConversationId,
            senderId: String(data.senderId || ''),
            senderRole: data.senderRole || 'client',
            messageType: data.messageType || 'text',
            paymentRequestId: typeof data.paymentRequestId === 'string' ? data.paymentRequestId : undefined,
            text: String(data.text || ''),
            timestamp: tsToIso(data.createdAt),
            read: Boolean(data.read),
            isPending: d.metadata.hasPendingWrites,
            bookingRef: data.bookingRef,
          };
        });
        setActiveMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding, activeConversationId]);

  // Live subscription: Chat Payment Requests (Cherry Escrow)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    const mapReq = (d: { id: string; data: () => Record<string, any> }): PaymentRequest => {
      const data = d.data();
      return {
        id: d.id,
        conversationId: String(data.conversationId || ''),
        bookingId: typeof data.bookingId === 'string' ? data.bookingId : undefined,
        clientId: String(data.clientId || ''),
        clientName: String(data.clientName || ''),
        providerId: String(data.providerId || ''),
        providerOwnerUid: String(data.providerOwnerUid || ''),
        providerName: String(data.providerName || ''),
        amountKes: Number(data.amountKes || 0),
        platformFeeKes: Number(data.platformFeeKes || 0),
        providerPayoutKes: Number(data.providerPayoutKes || 0),
        description: String(data.description || ''),
        status: data.status || 'requested',
        paymentMethod: data.paymentMethod,
        paidAt: data.paidAt ? tsToIso(data.paidAt) : undefined,
        releasedAt: data.releasedAt ? tsToIso(data.releasedAt) : undefined,
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    };

    if (isSystemAdmin && adminViewActive) {
      return onSnapshot(
        query(collection(db, 'paymentRequests'), limit(60)),
        (snap) => {
          setPaymentRequests(
            snap.docs.map(mapReq).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'paymentRequests')
      );
    }

    let clientItems: PaymentRequest[] = [];
    let providerItems: PaymentRequest[] = [];
    const mergeAndSet = () => {
      const byId: Record<string, PaymentRequest> = {};
      for (const p of clientItems) byId[p.id] = p;
      for (const p of providerItems) byId[p.id] = p;
      setPaymentRequests(
        Object.values(byId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
    };

    const unsubC = onSnapshot(
      query(collection(db, 'paymentRequests'), where('clientId', '==', uid), limit(50)),
      (snap) => {
        clientItems = snap.docs.map(mapReq);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'paymentRequests')
    );

    const unsubP = onSnapshot(
      query(collection(db, 'paymentRequests'), where('providerOwnerUid', '==', uid), limit(50)),
      (snap) => {
        providerItems = snap.docs.map(mapReq);
        mergeAndSet();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'paymentRequests')
    );

    return () => {
      unsubC();
      unsubP();
    };
  }, [authReady, firebaseUser?.uid, needsOnboarding, isSystemAdmin, adminViewActive]);

  // Live subscription: Notifications + In-app live alert banner
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50)),
      (snap) => {
        const list: AppNotification[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderId: String(data.senderId || ''),
              recipientRole: (data.recipientRole === 'provider' ? 'provider' : 'client') as 'client' | 'provider',
              recipientId: String(data.recipientId || ''),
              type: data.type || 'message',
              title: String(data.title || ''),
              body: String(data.body || ''),
              timestamp: tsToIso(data.createdAt),
              read: Boolean(data.read),
              relatedBookingId: data.relatedBookingId,
              relatedConversationId: data.relatedConversationId,
            };
          })
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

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
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding]);

  // Live subscription: Swipes
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'swipes'), where('clientId', '==', uid), limit(200)),
      (snap) => {
        setSwipes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              clientId: String(data.clientId || ''),
              providerId: String(data.providerId || ''),
              direction: data.direction === 'right' ? 'right' : 'left',
              createdAt: tsToIso(data.createdAt),
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'swipes')
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding]);

  // Live subscription: Reviews for selected provider detail
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !selectedProviderId) {
      setProviderReviews([]);
      return;
    }
    const path = `providers/${selectedProviderId}/reviews`;
    return onSnapshot(
      query(collection(db, path), where('verifiedBooking', '==', true), limit(30)),
      (snap) => {
        setProviderReviews(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                clientId: String(data.clientId || ''),
                providerId: String(data.providerId || selectedProviderId),
                clientName: String(data.clientName || 'Member'),
                rating: Number(data.rating || 5),
                date: tsToIso(data.createdAt).slice(0, 10),
                comment: String(data.comment || ''),
                serviceTitle: String(data.serviceTitle || ''),
                verifiedBooking: Boolean(data.verifiedBooking),
              };
            })
            .sort((a, b) => b.date.localeCompare(a.date))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
  }, [authReady, firebaseUser?.uid, selectedProviderId]);

  // Live subscription: Reports (reporter or admin)
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || needsOnboarding) return;
    const uid = firebaseUser.uid;
    const q = isSystemAdmin && adminViewActive
      ? query(collection(db, 'reports'), limit(50))
      : query(collection(db, 'reports'), where('reporterId', '==', uid), limit(30));

    return onSnapshot(
      q,
      (snap) => {
        setReports(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                reporterId: String(data.reporterId || ''),
                reporterRole: (data.reporterRole === 'provider' ? 'provider' : 'client') as 'client' | 'provider',
                reporterName: String(data.reporterName || ''),
                targetType: data.targetType || 'provider',
                targetId: String(data.targetId || ''),
                targetName: String(data.targetName || ''),
                reason: String(data.reason || ''),
                details: String(data.details || ''),
                status: data.status || 'open',
                resolutionNote: data.resolutionNote,
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              };
            })
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
    );
  }, [authReady, firebaseUser?.uid, needsOnboarding, isSystemAdmin, adminViewActive]);

  // Admin-only Users list
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !isSystemAdmin || !adminViewActive) {
      setAllUsers([]);
      return;
    }
    return onSnapshot(
      query(collection(db, 'users'), limit(50)),
      (snap) => {
        setAllUsers(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              id: d.id,
              role: data.role === 'provider' ? 'provider' : 'client',
              displayName: String(data.displayName || ''),
              email: String(data.email || ''),
              phone: String(data.phone || ''),
              ageConfirmed: Boolean(data.ageConfirmed),
              avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
              initials: String(data.initials || 'CH'),
              neighborhood: String(data.neighborhood || 'Westlands'),
              city: String(data.city || 'Nairobi, Kenya'),
              bio: String(data.bio || ''),
              memberSince: tsToIso(data.createdAt).slice(0, 7),
              isVerified: Boolean(data.isVerified),
              accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
              preferredCurrency: data.preferredCurrency === 'USD' ? 'USD' : 'KES',
              savedProviderIds: Array.isArray(data.savedProviderIds) ? data.savedProviderIds : [],
              recentlyViewedIds: Array.isArray(data.recentlyViewedIds) ? data.recentlyViewedIds : [],
              blockedIds: Array.isArray(data.blockedIds) ? data.blockedIds : [],
              privacy: data.privacy ?? {
                discreetBillingDescriptor: true,
                hideLastSeen: false,
                requireMutualLocationConsent: true,
                allowProfilePreviewToProviders: true,
              },
              security: data.security ?? {
                twoFactorEnabled: false,
                loginAlerts: true,
                autoLockMinutes: 30,
              },
              trustedContact: data.trustedContact ?? { name: '', phone: '' },
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );
  }, [authReady, firebaseUser?.uid, isSystemAdmin, adminViewActive]);

  // Own Provider Profile (if active user is a provider)
  const activeProvider = useMemo(() => {
    if (!firebaseUser?.uid) return null;
    return providers.find((p) => p.ownerUid === firebaseUser.uid && !p.isDemoSample) ??
      providers.find((p) => p.ownerUid === firebaseUser.uid) ??
      null;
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
        setLocationLabel(selectedLocation === 'All Nairobi' ? 'Nairobi CBD' : selectedLocation);
        pushToast({
          title: 'Using Nairobi neighborhood center',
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

  // Currency persistence
  const setCurrency = useCallback(
    (next: CurrencyCode) => {
      setCurrencyState(next);
      if (firebaseUser?.uid && userAccount) {
        updateDoc(doc(db, 'users', firebaseUser.uid), {
          preferredCurrency: next,
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`)
        );
      }
    },
    [firebaseUser?.uid, userAccount]
  );

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'KES' ? 'USD' : 'KES');
  }, [currency, setCurrency]);

  // Counters
  const unreadClientMessages = useMemo(
    () =>
      conversations
        .filter((c) => c.clientId === firebaseUser?.uid)
        .reduce((acc, c) => acc + c.unreadByClient, 0),
    [conversations, firebaseUser?.uid]
  );

  const unreadProviderMessages = useMemo(
    () =>
      conversations
        .filter((c) => c.providerOwnerUid === firebaseUser?.uid)
        .reduce((acc, c) => acc + c.unreadByProvider, 0),
    [conversations, firebaseUser?.uid]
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

  // Navigation helpers
  const navigateClient = useCallback(
    (
      route: ClientRoute,
      options?: { providerId?: string; search?: string; category?: string; conversationId?: string }
    ) => {
      if (options?.providerId) setSelectedProviderId(options.providerId);
      if (options?.search !== undefined) setExploreSearchQuery(options.search);
      if (options?.category !== undefined) setExploreCategoryFilter(options.category);
      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setClientRoute(route);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const navigateProvider = useCallback(
    (route: ProviderRoute, options?: { conversationId?: string }) => {
      if (options?.conversationId !== undefined) setActiveConversationId(options.conversationId);
      setProviderRoute(route);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const navigateAdmin = useCallback((route: AdminRoute) => {
    setAdminRoute(route);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openBookingModal = useCallback((providerId: string) => {
    setBookingModalProviderId(providerId);
  }, []);

  const closeBookingModal = useCallback(() => {
    setBookingModalProviderId(null);
  }, []);

  const openReportModal = useCallback((target: ReportTarget) => {
    setReportTarget(target);
  }, []);

  const closeReportModal = useCallback(() => {
    setReportTarget(null);
  }, []);

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast({
        title: 'Signed in with Google',
        variant: 'success',
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      pushToast({
        title: 'Sign-in interrupted',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  }, [pushToast]);

  const completeOnboarding = useCallback(
    async (payload: {
      role: 'client' | 'provider';
      displayName: string;
      neighborhood: string;
      age: number;
      bio?: string;
      phone?: string;
    }) => {
      const user = auth.currentUser;
      if (!user) return;

      const cleanName = payload.displayName.trim().slice(0, 80) || 'Cherry Member';
      const initials =
        cleanName
          .split(' ')
          .filter(Boolean)
          .map((w) => w[0]?.toUpperCase())
          .slice(0, 2)
          .join('') || 'CH';

      const coords = NAIROBI_HUB_COORDS[payload.neighborhood] ?? NAIROBI_CENTER;
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', user.uid);

      const userData = {
        uid: user.uid,
        role: payload.role,
        displayName: cleanName,
        email: (user.email || '').slice(0, 160),
        phone: (payload.phone || '').slice(0, 40),
        initials,
        ...(user.photoURL ? { avatarUrl: user.photoURL.slice(0, 500) } : {}),
        neighborhood: payload.neighborhood,
        city: 'Nairobi, Kenya',
        bio: (payload.bio || '').trim().slice(0, 600),
        ageConfirmed: true,
        isVerified: false,
        accountStatus: 'active',
        preferredCurrency: currency,
        savedProviderIds: [],
        recentlyViewedIds: [],
        blockedIds: [],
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
        trustedContact: { name: '', phone: '' },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(userRef, userData);

      if (payload.role === 'provider') {
        const providerRef = doc(db, 'providers', user.uid);
        batch.set(providerRef, {
          ownerUid: user.uid,
          displayName: cleanName,
          age: Math.max(18, Math.min(99, payload.age)),
          headline: `Nairobi luxury dining & social companion in ${payload.neighborhood}`,
          shortBio: (
            payload.bio?.trim() ||
            `Verified-pending companion hosting dinners and curated evenings across ${payload.neighborhood}.`
          ).slice(0, 320),
          fullBio: (
            payload.bio?.trim() ||
            `Welcome to my Cherry Nairobi profile. Complete your gallery portraits, hourly rates in KES, and availability in Profile settings.`
          ).slice(0, 2000),
          neighborhood: payload.neighborhood,
          city: 'Nairobi, Kenya',
          lat: coords.lat,
          lng: coords.lng,
          startingPriceKes: 12000,
          rating: 5.0,
          reviewCount: 0,
          profileViews: 1,
          isOnline: true,
          availabilityLabel: 'Available today',
          isFeatured: false,
          isDiscreetPortfolio: false,
          isDemoSample: false,
          verificationStatus: 'pending',
          accountStatus: 'active',
          joinedDate: 'Dec 2026',
          responseTime: 'New member',
          languages: ['English', 'Swahili'],
          serviceAreas: [payload.neighborhood, 'Westlands', 'Kilimani'],
          durations: [2, 3, 4],
          boundaries: [
            'Platonic social companionship and event hosting only',
            'First meetings strictly in verified public hospitality venues',
          ],
          categories: ['Fine Dining', 'Galas & Events'],
          photos: user.photoURL
            ? [
                {
                  id: generateId('ph'),
                  url: user.photoURL.slice(0, 500),
                  caption: 'Profile portrait',
                  isPrimary: true,
                },
              ]
            : [],
          services: [
            {
              id: generateId('srv'),
              title: 'Fine Dining & Rooftop Evening',
              category: 'Fine Dining',
              description: `Curated dinner companionship in ${payload.neighborhood} and greater Nairobi.`,
              hourlyRateKes: 12000,
              minHours: 2,
            },
          ],
          availability: [
            { day: 'Mon', enabled: true, slots: ['18:00', '20:00'] },
            { day: 'Tue', enabled: true, slots: ['18:00', '20:00'] },
            { day: 'Wed', enabled: true, slots: ['18:00', '20:00'] },
            { day: 'Thu', enabled: true, slots: ['18:00', '20:00'] },
            { day: 'Fri', enabled: true, slots: ['17:00', '19:30'] },
            { day: 'Sat', enabled: true, slots: ['14:00', '19:00'] },
            { day: 'Sun', enabled: false, slots: [] },
          ],
          cancellationPolicy: 'Free cancellation up to 24 hours prior to engagement.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        setNeedsOnboarding(false);
        await seedNairobiSampleData();
        if (payload.role === 'provider') setProviderRoute('profile');
        else setClientRoute('home');
        pushToast({
          title: 'Account created',
          description: `Welcome to cherry Nairobi, ${cleanName}.`,
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [currency, pushToast, seedNairobiSampleData]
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
    await signOut(auth);
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [pushToast]);

  // Client Actions
  const toggleSaveProvider = useCallback(
    async (providerId: string) => {
      if (!firebaseUser?.uid || !userAccount) return;
      const exists = userAccount.savedProviderIds.includes(providerId);
      const next = exists
        ? userAccount.savedProviderIds.filter((id) => id !== providerId)
        : [providerId, ...userAccount.savedProviderIds].slice(0, 100);
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          savedProviderIds: next,
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: exists ? 'Removed from favorites' : 'Saved to favorites',
          variant: 'info',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser?.uid, userAccount, pushToast]
  );

  const viewProviderProfile = useCallback(
    (providerId: string) => {
      setSelectedProviderId(providerId);
      setClientRoute('provider-detail');
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (firebaseUser?.uid && userAccount) {
        const nextRecent = [
          providerId,
          ...userAccount.recentlyViewedIds.filter((id) => id !== providerId),
        ].slice(0, 12);
        updateDoc(doc(db, 'users', firebaseUser.uid), {
          recentlyViewedIds: nextRecent,
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        updateDoc(doc(db, 'providers', providerId), {
          profileViews: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    },
    [firebaseUser?.uid, userAccount]
  );

  const recordSwipe = useCallback(
    async (providerId: string, direction: 'left' | 'right') => {
      const uid = firebaseUser?.uid;
      if (!uid) return;
      const swipeId = `${uid}_${providerId}`;
      try {
        await setDoc(doc(db, 'swipes', swipeId), {
          clientId: uid,
          providerId,
          direction,
          createdAt: serverTimestamp(),
        });
        if (direction === 'right' && userAccount && !userAccount.savedProviderIds.includes(providerId)) {
          const nextSaved = [providerId, ...userAccount.savedProviderIds].slice(0, 100);
          await updateDoc(doc(db, 'users', uid), {
            savedProviderIds: nextSaved,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `swipes/${swipeId}`);
      }
    },
    [firebaseUser?.uid, userAccount]
  );

  const updateClientProfile = useCallback(
    async (patch: Partial<ClientProfile>) => {
      if (!firebaseUser?.uid) return;
      const allowedPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const keys: Array<keyof ClientProfile> = [
        'displayName',
        'phone',
        'initials',
        'avatarUrl',
        'neighborhood',
        'city',
        'bio',
        'preferredCurrency',
        'savedProviderIds',
        'recentlyViewedIds',
        'blockedIds',
        'privacy',
        'security',
        'trustedContact',
      ];
      for (const k of keys) {
        if (patch[k] !== undefined) allowedPatch[k] = patch[k];
      }
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), allowedPatch);
        pushToast({ title: 'Profile settings saved', variant: 'success' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    },
    [firebaseUser?.uid, pushToast]
  );

  const submitBookingRequest = useCallback(
    async (input: CreateBookingInput): Promise<Booking | null> => {
      const uid = firebaseUser?.uid;
      if (!uid || !userAccount) return null;
      const provider = providers.find((p) => p.id === input.providerId);
      const service = provider?.services.find((s) => s.id === input.serviceId);
      if (!provider || !service) return null;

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

      const batch = writeBatch(db);
      const bookingRef = doc(db, 'bookings', bookingId);
      batch.set(bookingRef, {
        referenceCode,
        clientId: uid,
        clientName: userAccount.displayName,
        clientInitials: userAccount.initials,
        providerId: provider.id,
        providerOwnerUid: provider.ownerUid,
        providerName: provider.displayName,
        ...(getPrimaryPhoto(provider) ? { providerPhoto: getPrimaryPhoto(provider) } : {}),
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
        venueNotes: (input.venueNotes.trim() || `${provider.neighborhood} — Public hospitality venue`).slice(0, 300),
        clientNotes: input.clientNotes.trim().slice(0, 500),
        status: 'pending',
        locationSharing: forcedLocationSharing,
        escrowStatus: 'unpaid',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Notify provider
      const provNotifRef = doc(db, 'notifications', generateId('ntf'));
      batch.set(provNotifRef, {
        senderId: uid,
        recipientId: provider.ownerUid,
        recipientRole: 'provider',
        type: 'booking_request',
        title: `New booking request from ${userAccount.displayName}`,
        body: `${service.title} · Live location automatically enabled for ${provider.neighborhood}.`,
        read: false,
        relatedBookingId: bookingId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Notify client confirmation
      const clientNotifRef = doc(db, 'notifications', generateId('ntf'));
      batch.set(clientNotifRef, {
        senderId: uid,
        recipientId: uid,
        recipientRole: 'client',
        type: 'booking_request',
        title: `Request sent & location enabled`,
        body: `Reference ${referenceCode} sent to ${provider.displayName}. Live location sharing is now active.`,
        read: false,
        relatedBookingId: bookingId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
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
          providerPhoto: getPrimaryPhoto(provider),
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
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
        return null;
      }
    },
    [firebaseUser?.uid, userAccount, providers, userCoords, requestUserLocation, pushToast]
  );

  const acceptBookingRequest = useCallback(
    async (bookingId: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', bookingId), {
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: target.clientId,
        recipientRole: 'client',
        type: 'booking_accepted',
        title: `${target.providerName} accepted your request`,
        body: `${target.serviceTitle} (${target.referenceCode}) is confirmed for ${target.date}.`,
        read: false,
        relatedBookingId: target.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        pushToast({
          title: 'Request accepted',
          description: `${target.clientName} has been notified.`,
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [firebaseUser?.uid, bookings, pushToast]
  );

  const rejectBookingRequest = useCallback(
    async (bookingId: string, reason?: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
      const cleaned = (reason?.trim() || 'Unavailable for the requested time window.').slice(0, 300);
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', bookingId), {
        status: 'rejected',
        rejectionReason: cleaned,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: target.clientId,
        recipientRole: 'client',
        type: 'booking_rejected',
        title: `Request declined by ${target.providerName}`,
        body: `${target.referenceCode}: ${cleaned}`,
        read: false,
        relatedBookingId: target.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        pushToast({ title: 'Request declined', variant: 'info' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [firebaseUser?.uid, bookings, pushToast]
  );

  const updateBookingStatus = useCallback(
    async (bookingId: string, nextStatus: BookingStatus) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
      const batch = writeBatch(db);

      const heldEscrows =
        nextStatus === 'completed'
          ? paymentRequests.filter(
              (pr) =>
                pr.status === 'held_in_escrow' &&
                (pr.bookingId === bookingId ||
                  (pr.clientId === target.clientId && pr.providerId === target.providerId))
            )
          : [];

      batch.update(doc(db, 'bookings', bookingId), {
        status: nextStatus,
        ...(heldEscrows.length > 0 ? { escrowStatus: 'released' } : {}),
        updatedAt: serverTimestamp(),
      });

      for (const pr of heldEscrows) {
        batch.update(doc(db, 'paymentRequests', pr.id), {
          status: 'released',
          releasedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const releaseMsg = `Service completed (${target.referenceCode}) — Cherry released KSh ${pr.providerPayoutKes.toLocaleString()} from escrow to ${pr.providerName}.`;
        batch.set(doc(db, 'conversations', pr.conversationId, 'messages', generateId('msg')), {
          senderId: uid,
          senderRole: 'system',
          messageType: 'system',
          paymentRequestId: pr.id,
          text: releaseMsg,
          read: false,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'conversations', pr.conversationId), {
          lastMessageText: releaseMsg.slice(0, 600),
          lastMessageSenderId: uid,
          unreadByClient: 1,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'notifications', generateId('ntf')), {
          senderId: uid,
          recipientId: pr.providerOwnerUid,
          recipientRole: 'provider',
          type: 'payment',
          title: 'Escrow payout released',
          body: `KSh ${pr.providerPayoutKes.toLocaleString()} released after service completion.`,
          read: false,
          relatedBookingId: bookingId,
          relatedConversationId: pr.conversationId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: target.clientId,
        recipientRole: 'client',
        type: nextStatus === 'completed' ? 'booking_completed' : 'booking_confirmed',
        title: `Booking ${target.referenceCode} updated`,
        body:
          heldEscrows.length > 0
            ? `Marked completed by ${target.providerName}. Held escrow funds have been released.`
            : `Status changed to ${nextStatus.replace('_', ' ')} by ${target.providerName}.`,
        read: false,
        relatedBookingId: target.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        pushToast({
          title: heldEscrows.length > 0 ? 'Booking completed & escrow released' : 'Booking status updated',
          description: `${target.referenceCode} is now ${nextStatus.replace('_', ' ')}.`,
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [firebaseUser?.uid, bookings, paymentRequests, pushToast]
  );

  const cancelBooking = useCallback(
    async (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      if (!uid || !target) return;
      const note = (reason.trim() || `Cancelled by ${by}.`).slice(0, 300);
      const batch = writeBatch(db);
      batch.update(doc(db, 'bookings', bookingId), {
        status: 'cancelled',
        cancellationReason: note,
        cancelledBy: by,
        locationSharing: { clientConsent: false, providerConsent: false },
        updatedAt: serverTimestamp(),
      });
      if (by !== 'provider') {
        batch.set(doc(db, 'notifications', generateId('ntf')), {
          senderId: uid,
          recipientId: target.providerOwnerUid,
          recipientRole: 'provider',
          type: 'booking_cancelled',
          title: `Booking cancelled (${target.referenceCode})`,
          body: `${target.clientName} cancelled ${target.serviceTitle}. Reason: ${note}`,
          read: false,
          relatedBookingId: target.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (by !== 'client') {
        batch.set(doc(db, 'notifications', generateId('ntf')), {
          senderId: uid,
          recipientId: target.clientId,
          recipientRole: 'client',
          type: 'booking_cancelled',
          title: `Booking cancelled (${target.referenceCode})`,
          body: `${target.serviceTitle} was cancelled. Reason: ${note}`,
          read: false,
          relatedBookingId: target.id,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        pushToast({
          title: 'Booking cancelled',
          description: `${target.referenceCode} moved to Cancelled.`,
          variant: 'warning',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [firebaseUser?.uid, bookings, pushToast]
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
      try {
        await updateDoc(doc(db, 'bookings', bookingId), {
          locationSharing: nextSharing,
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: 'Live location refreshed',
          description: 'Location sharing remains forced ON while this booking is active.',
          variant: 'info',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      }
    },
    [bookings, userCoords, requestUserLocation, pushToast]
  );

  const submitReview = useCallback(
    async (bookingId: string, rating: number, comment: string) => {
      const uid = firebaseUser?.uid;
      const target = bookings.find((b) => b.id === bookingId);
      const prov = providers.find((p) => p.id === target?.providerId);
      if (!uid || !target || !prov) return;

      const nextCount = prov.reviewCount + 1;
      const nextRating = Number(((prov.rating * prov.reviewCount + rating) / nextCount).toFixed(2));
      const batch = writeBatch(db);

      batch.set(doc(db, 'providers', prov.id, 'reviews', generateId('rev')), {
        clientId: uid,
        providerId: prov.id,
        clientName: `${target.clientName.split(' ')[0]} ${target.clientName.split(' ')[1]?.[0] ?? ''}.`.trim(),
        rating,
        comment: comment.trim().slice(0, 800),
        serviceTitle: target.serviceTitle,
        verifiedBooking: true,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'bookings', bookingId), {
        reviewSubmitted: true,
        updatedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'providers', prov.id), {
        rating: nextRating,
        reviewCount: nextCount,
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        pushToast({
          title: 'Review published',
          description: `Thank you for leaving feedback for ${target.providerName}.`,
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `providers/${prov.id}/reviews`);
      }
    },
    [firebaseUser?.uid, bookings, providers, pushToast]
  );

  // Provider Actions
  const updateProviderProfile = useCallback(
    async (patch: Partial<ProviderProfile>) => {
      if (!activeProvider) return;
      const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
      const keys: Array<keyof ProviderProfile> = [
        'displayName',
        'age',
        'headline',
        'shortBio',
        'fullBio',
        'neighborhood',
        'city',
        'lat',
        'lng',
        'startingPriceKes',
        'isOnline',
        'availabilityLabel',
        'isDiscreetPortfolio',
        'responseTime',
        'languages',
        'serviceAreas',
        'durations',
        'boundaries',
        'categories',
        'photos',
        'services',
        'availability',
        'cancellationPolicy',
      ];
      for (const k of keys) {
        if (patch[k] !== undefined) allowed[k] = patch[k];
      }
      if (Array.isArray(patch.services) && patch.services.length > 0) {
        allowed.startingPriceKes = Math.min(...patch.services.map((s) => s.hourlyRateKes));
      }
      try {
        await updateDoc(doc(db, 'providers', activeProvider.id), allowed);
        pushToast({ title: 'Companion profile saved', variant: 'success' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `providers/${activeProvider.id}`);
      }
    },
    [activeProvider, pushToast]
  );

  const toggleProviderOnline = useCallback(async () => {
    if (!activeProvider) return;
    const nextOnline = !activeProvider.isOnline;
    await updateProviderProfile({
      isOnline: nextOnline,
      availabilityLabel: nextOnline ? 'Available now' : 'Currently offline',
    });
  }, [activeProvider, updateProviderProfile]);

  const addProviderPhoto = useCallback(
    async (photo: Omit<ProviderPhoto, 'id'>) => {
      if (!activeProvider) return;
      const newPhoto: ProviderPhoto = { ...photo, id: generateId('ph') };
      const makePrimary = photo.isPrimary || activeProvider.photos.length === 0;
      const base = makePrimary
        ? activeProvider.photos.map((ph) => ({ ...ph, isPrimary: false }))
        : activeProvider.photos;
      const nextPhotos = [...base, { ...newPhoto, isPrimary: makePrimary }].slice(0, 6);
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
      const next = activeProvider.photos.map((ph) => ({ ...ph, isPrimary: ph.id === photoId }));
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
      await updateProviderProfile({ services: nextServices });
    },
    [activeProvider, updateProviderProfile]
  );

  const updateProviderAvailability = useCallback(
    async (availability: AvailabilityDay[]) => {
      await updateProviderProfile({ availability });
    },
    [updateProviderProfile]
  );

  // Messaging (WhatsApp style backed by Firestore)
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
      if (!provider) {
        pushToast({
          title: 'Companion unavailable',
          description: 'This companion profile could not be found.',
          variant: 'warning',
        });
        return null;
      }

      const convId = `${uid}_${providerId}`;
      let existingConv = conversations.find(
        (c) => c.id === convId || (c.clientId === uid && c.providerId === providerId)
      );

      // Verify in Firestore in case conversation exists beyond local listener limit(30)
      if (!existingConv) {
        try {
          const snap = await getDoc(doc(db, 'conversations', convId));
          if (snap.exists()) {
            const data = snap.data();
            existingConv = {
              id: snap.id,
              clientId: String(data.clientId || uid),
              clientName: String(data.clientName || userAccount.displayName),
              clientInitials: String(data.clientInitials || userAccount.initials || 'CH'),
              providerId: String(data.providerId || providerId),
              providerOwnerUid: String(data.providerOwnerUid || provider.ownerUid),
              providerName: String(data.providerName || provider.displayName),
              providerPhoto: typeof data.providerPhoto === 'string' ? data.providerPhoto : undefined,
              providerNeighborhood: String(data.providerNeighborhood || provider.neighborhood),
              lastMessageText: String(data.lastMessageText || ''),
              lastMessageSenderId: data.lastMessageSenderId,
              lastMessageAt: tsToIso(data.updatedAt),
              unreadByClient: Number(data.unreadByClient || 0),
              unreadByProvider: Number(data.unreadByProvider || 0),
              isBlocked: Boolean(data.isBlocked),
              blockedBy: data.blockedBy,
            };
          }
        } catch {
          // Non-existent doc or offline check: proceed cleanly to batch creation
        }
      }

      if (existingConv) {
        setActiveConversationId(existingConv.id);
        setClientRoute('messages');
        if (initialPrompt?.trim() && !existingConv.isBlocked) {
          const text = initialPrompt.trim().slice(0, 1200);
          const batch = writeBatch(db);
          batch.set(doc(db, 'conversations', existingConv.id, 'messages', generateId('msg')), {
            senderId: uid,
            senderRole: 'client',
            text,
            read: false,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'conversations', existingConv.id), {
            lastMessageText: text.slice(0, 600),
            lastMessageSenderId: uid,
            unreadByProvider: existingConv.unreadByProvider + 1,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'notifications', generateId('ntf')), {
            senderId: uid,
            recipientId: provider.ownerUid,
            recipientRole: 'provider',
            type: 'message',
            title: `Message from ${userAccount.displayName}`.slice(0, 140),
            body: text.slice(0, 140),
            read: false,
            relatedConversationId: existingConv.id,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          try {
            await batch.commit();
          } catch (err) {
            pushToast({
              title: 'Could not send message',
              description: 'Please try again in a moment.',
              variant: 'warning',
            });
            handleFirestoreError(err, OperationType.WRITE, `conversations/${existingConv.id}`);
          }
        }
        return existingConv.id;
      }

      const firstText = (
        initialPrompt?.trim() ||
        `Hello ${provider.displayName.split(' ')[0]}, I'd love to connect on cherry.`
      ).slice(0, 1200);
      const primaryPhoto = getPrimaryPhoto(provider);

      const batch = writeBatch(db);
      batch.set(doc(db, 'conversations', convId), {
        clientId: uid,
        clientName: (userAccount.displayName || 'Cherry Member').slice(0, 80),
        clientInitials: (userAccount.initials || 'CH').slice(0, 4),
        providerId: provider.id,
        providerOwnerUid: provider.ownerUid,
        providerName: (provider.displayName || 'Companion').slice(0, 80),
        ...(primaryPhoto ? { providerPhoto: primaryPhoto.slice(0, 200000) } : {}),
        providerNeighborhood: (provider.neighborhood || 'Nairobi').slice(0, 80),
        lastMessageText: firstText.slice(0, 600),
        lastMessageSenderId: uid,
        unreadByClient: 0,
        unreadByProvider: 1,
        isBlocked: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'conversations', convId, 'messages', generateId('msg')), {
        senderId: uid,
        senderRole: 'client',
        messageType: 'text',
        text: firstText,
        read: false,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: provider.ownerUid,
        recipientRole: 'provider',
        type: 'message',
        title: `New chat from ${userAccount.displayName}`.slice(0, 140),
        body: firstText.slice(0, 140),
        read: false,
        relatedConversationId: convId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        setActiveConversationId(convId);
        setClientRoute('messages');
        return convId;
      } catch (err) {
        pushToast({
          title: 'Could not open chat',
          description: 'Please try again in a moment.',
          variant: 'warning',
        });
        handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}`);
      }
    },
    [firebaseUser?.uid, userAccount, providers, conversations, pushToast]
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

      const batch = writeBatch(db);
      batch.set(doc(db, 'conversations', conversationId, 'messages', generateId('msg')), {
        senderId: uid,
        senderRole,
        text: cleaned,
        read: false,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'conversations', conversationId), {
        lastMessageText: cleaned.slice(0, 600),
        lastMessageSenderId: uid,
        unreadByClient: isSenderProvider ? conv.unreadByClient + 1 : conv.unreadByClient,
        unreadByProvider: isSenderProvider ? conv.unreadByProvider : conv.unreadByProvider + 1,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId,
        recipientRole,
        type: 'message',
        title: `New message from ${isSenderProvider ? conv.providerName : conv.clientName}`,
        body: cleaned.slice(0, 140),
        read: false,
        relatedConversationId: conversationId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `conversations/${conversationId}/messages`);
      }
    },
    [firebaseUser?.uid, conversations, activeRole]
  );

  // Companion initiates a custom payment request inside chat (held in Cherry escrow upon payment)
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
      if (Number.isNaN(amountKes) || amountKes < 100 || !description) return null;

      const reqId = generateId('pay');
      const platformFeeKes = Math.round(amountKes * 0.1);
      const providerPayoutKes = amountKes - platformFeeKes;
      const previewText = `Payment request: KSh ${amountKes.toLocaleString()} — ${description}`;

      const batch = writeBatch(db);
      batch.set(doc(db, 'paymentRequests', reqId), {
        conversationId: conv.id,
        ...(input.bookingId ? { bookingId: input.bookingId } : {}),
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'conversations', conv.id, 'messages', generateId('msg')), {
        senderId: uid,
        senderRole: 'provider',
        messageType: 'payment_request',
        paymentRequestId: reqId,
        text: previewText.slice(0, 1200),
        read: false,
        createdAt: serverTimestamp(),
      });

      batch.update(doc(db, 'conversations', conv.id), {
        lastMessageText: previewText.slice(0, 600),
        lastMessageSenderId: uid,
        unreadByClient: conv.unreadByClient + 1,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: conv.clientId,
        recipientRole: 'client',
        type: 'payment',
        title: `${conv.providerName} requested payment`,
        body: `KSh ${amountKes.toLocaleString()} — ${description}. Held safely in Cherry escrow until service completion.`,
        read: false,
        relatedConversationId: conv.id,
        ...(input.bookingId ? { relatedBookingId: input.bookingId } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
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
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `paymentRequests/${reqId}`);
        return null;
      }
    },
    [firebaseUser?.uid, conversations, pushToast]
  );

  // Client funds the payment request — money is held safely by Cherry in escrow until service is done
  const payEscrowPaymentRequest = useCallback(
    async (paymentRequestId: string, paymentMethod: EscrowPaymentMethod) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!uid || !pr || pr.clientId !== uid || pr.status !== 'requested') return;

      const methodLabel =
        paymentMethod === 'mpesa' ? 'M-Pesa' : paymentMethod === 'card' ? 'Card' : 'Cherry Wallet';
      const systemText = `Payment of KSh ${pr.amountKes.toLocaleString()} via ${methodLabel} received. Cherry is holding these funds safely in escrow and will release payout after the service is completed.`;

      const batch = writeBatch(db);
      batch.update(doc(db, 'paymentRequests', pr.id), {
        status: 'held_in_escrow',
        paymentMethod,
        paidAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (pr.bookingId && bookings.some((b) => b.id === pr.bookingId)) {
        batch.update(doc(db, 'bookings', pr.bookingId), {
          escrowStatus: 'held_in_escrow',
          updatedAt: serverTimestamp(),
        });
      }

      if (conv) {
        batch.set(doc(db, 'conversations', conv.id, 'messages', generateId('msg')), {
          senderId: uid,
          senderRole: 'system',
          messageType: 'system',
          paymentRequestId: pr.id,
          text: systemText,
          read: false,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'conversations', conv.id), {
          lastMessageText: systemText.slice(0, 600),
          lastMessageSenderId: uid,
          unreadByProvider: conv.unreadByProvider + 1,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: pr.providerOwnerUid,
        recipientRole: 'provider',
        type: 'payment',
        title: 'Payment held in Cherry escrow',
        body: `${pr.clientName} paid KSh ${pr.amountKes.toLocaleString()} (${methodLabel}). Funds release after service completion.`,
        read: false,
        relatedConversationId: pr.conversationId,
        ...(pr.bookingId ? { relatedBookingId: pr.bookingId } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        pushToast({
          title: 'Payment held in Cherry escrow',
          description: 'Funds are protected and will release after the service is completed.',
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `paymentRequests/${pr.id}`);
      }
    },
    [firebaseUser?.uid, paymentRequests, conversations, bookings, pushToast]
  );

  const declinePaymentRequest = useCallback(
    async (paymentRequestId: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!uid || !pr || pr.clientId !== uid || pr.status !== 'requested') return;

      const text = `${pr.clientName} declined the KSh ${pr.amountKes.toLocaleString()} payment request.`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'paymentRequests', pr.id), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });

      if (conv) {
        batch.set(doc(db, 'conversations', conv.id, 'messages', generateId('msg')), {
          senderId: uid,
          senderRole: 'system',
          messageType: 'system',
          paymentRequestId: pr.id,
          text,
          read: false,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'conversations', conv.id), {
          lastMessageText: text.slice(0, 600),
          lastMessageSenderId: uid,
          unreadByProvider: conv.unreadByProvider + 1,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: pr.providerOwnerUid,
        recipientRole: 'provider',
        type: 'payment',
        title: 'Payment request declined',
        body: `${pr.clientName} declined the KSh ${pr.amountKes.toLocaleString()} request.`,
        read: false,
        relatedConversationId: pr.conversationId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        pushToast({ title: 'Payment request declined', variant: 'info' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `paymentRequests/${pr.id}`);
      }
    },
    [firebaseUser?.uid, paymentRequests, conversations, pushToast]
  );

  // Service done -> Cherry releases held escrow funds to companion
  const releaseEscrowPayment = useCallback(
    async (paymentRequestId: string) => {
      const uid = firebaseUser?.uid;
      const pr = paymentRequests.find((p) => p.id === paymentRequestId);
      const conv = conversations.find((c) => c.id === pr?.conversationId);
      if (!uid || !pr || pr.status !== 'held_in_escrow') return;
      if (pr.clientId !== uid && pr.providerOwnerUid !== uid) return;

      const isClientReleasing = pr.clientId === uid;
      const text = `Service completed — Cherry released KSh ${pr.providerPayoutKes.toLocaleString()} from escrow to ${pr.providerName}.`;
      const batch = writeBatch(db);
      batch.update(doc(db, 'paymentRequests', pr.id), {
        status: 'released',
        releasedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (pr.bookingId && bookings.some((b) => b.id === pr.bookingId)) {
        batch.update(doc(db, 'bookings', pr.bookingId), {
          escrowStatus: 'released',
          updatedAt: serverTimestamp(),
        });
      }

      if (conv) {
        batch.set(doc(db, 'conversations', conv.id, 'messages', generateId('msg')), {
          senderId: uid,
          senderRole: 'system',
          messageType: 'system',
          paymentRequestId: pr.id,
          text,
          read: false,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'conversations', conv.id), {
          lastMessageText: text.slice(0, 600),
          lastMessageSenderId: uid,
          unreadByClient: isClientReleasing ? conv.unreadByClient : conv.unreadByClient + 1,
          unreadByProvider: isClientReleasing ? conv.unreadByProvider + 1 : conv.unreadByProvider,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: pr.providerOwnerUid,
        recipientRole: 'provider',
        type: 'payment',
        title: 'Escrow funds released',
        body: `KSh ${pr.providerPayoutKes.toLocaleString()} net payout has been released for "${pr.description}".`,
        read: false,
        relatedConversationId: pr.conversationId,
        ...(pr.bookingId ? { relatedBookingId: pr.bookingId } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!isClientReleasing) {
        batch.set(doc(db, 'notifications', generateId('ntf')), {
          senderId: uid,
          recipientId: pr.clientId,
          recipientRole: 'client',
          type: 'payment',
          title: 'Service marked completed · Escrow released',
          body: `Escrow payment of KSh ${pr.amountKes.toLocaleString()} was released to ${pr.providerName}.`,
          read: false,
          relatedConversationId: pr.conversationId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
        pushToast({
          title: 'Escrow released',
          description: `KSh ${pr.providerPayoutKes.toLocaleString()} released to ${pr.providerName}.`,
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `paymentRequests/${pr.id}`);
      }
    },
    [firebaseUser?.uid, paymentRequests, conversations, bookings, pushToast]
  );

  const markConversationRead = useCallback(
    async (conversationId: string) => {
      const uid = firebaseUser?.uid;
      const conv = conversations.find((c) => c.id === conversationId);
      if (!uid || !conv || markingReadRef.current[conversationId]) return;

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
        const batch = writeBatch(db);
        if (needsConvReset) {
          batch.update(doc(db, 'conversations', conversationId), {
            unreadByClient: isProvSide ? conv.unreadByClient : 0,
            unreadByProvider: isProvSide ? 0 : conv.unreadByProvider,
            updatedAt: serverTimestamp(),
          });
        }
        for (const msg of unreadIncoming.slice(0, 100)) {
          batch.update(doc(db, 'conversations', conversationId, 'messages', msg.id), {
            read: true,
          });
        }
        await batch.commit();
      } catch {
        // Non-blocking read receipt
      } finally {
        markingReadRef.current[conversationId] = false;
      }
    },
    [firebaseUser?.uid, conversations, activeRole, activeMessages]
  );

  const toggleBlockConversation = useCallback(
    async (conversationId: string) => {
      const conv = conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const nextBlocked = !conv.isBlocked;
      try {
        await updateDoc(doc(db, 'conversations', conversationId), {
          isBlocked: nextBlocked,
          blockedBy: activeRole === 'provider' ? 'provider' : 'client',
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: nextBlocked ? 'Conversation blocked' : 'Conversation unblocked',
          variant: nextBlocked ? 'warning' : 'info',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `conversations/${conversationId}`);
      }
    },
    [conversations, activeRole, pushToast]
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
  const markNotificationRead = useCallback(async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (!unread.length) return;
    const batch = writeBatch(db);
    for (const n of unread.slice(0, 40)) {
      batch.update(doc(db, 'notifications', n.id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      pushToast({ title: 'All notifications marked read', variant: 'info' });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  }, [notifications, pushToast]);

  // Safety & Admin
  const submitSafetyReport = useCallback(
    async (input: {
      targetType: SafetyReport['targetType'];
      targetId: string;
      targetName: string;
      reason: string;
      details: string;
    }) => {
      const uid = firebaseUser?.uid;
      if (!uid || !userAccount) return;
      const reportId = generateId('rpt');
      try {
        await setDoc(doc(db, 'reports', reportId), {
          reporterId: uid,
          reporterRole: activeRole === 'provider' ? 'provider' : 'client',
          reporterName: userAccount.displayName,
          targetType: input.targetType,
          targetId: input.targetId,
          targetName: input.targetName.slice(0, 120),
          reason: input.reason.slice(0, 160),
          details: input.details.trim().slice(0, 1000),
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: 'Safety report submitted',
          description: 'Our Trust & Safety team has received your confidential report.',
          variant: 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
      }
    },
    [firebaseUser?.uid, userAccount, activeRole, pushToast]
  );

  const adminSetProviderVerification = useCallback(
    async (providerId: string, status: VerificationStatus) => {
      const uid = firebaseUser?.uid;
      const prov = providers.find((p) => p.id === providerId);
      if (!uid || !prov) return;
      const batch = writeBatch(db);
      batch.update(doc(db, 'providers', providerId), {
        verificationStatus: status,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', generateId('ntf')), {
        senderId: uid,
        recipientId: prov.ownerUid,
        recipientRole: 'provider',
        type: 'verification',
        title: `Verification status: ${status}`,
        body:
          status === 'verified'
            ? 'Congratulations! Your Cherry companion profile now carries a verified badge.'
            : `Your verification review was updated to ${status}.`,
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      try {
        await batch.commit();
        pushToast({ title: `Verification set to ${status}`, variant: 'success' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `providers/${providerId}`);
      }
    },
    [firebaseUser?.uid, providers, pushToast]
  );

  const adminToggleProviderFeatured = useCallback(
    async (providerId: string) => {
      const prov = providers.find((p) => p.id === providerId);
      if (!prov) return;
      try {
        await updateDoc(doc(db, 'providers', providerId), {
          isFeatured: !prov.isFeatured,
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: !prov.isFeatured ? 'Companion featured' : 'Removed from featured',
          variant: 'info',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `providers/${providerId}`);
      }
    },
    [providers, pushToast]
  );

  const adminSetAccountStatus = useCallback(
    async (type: 'client' | 'provider', id: string, status: AccountStatus) => {
      const path = type === 'provider' ? `providers/${id}` : `users/${id}`;
      try {
        await updateDoc(doc(db, type === 'provider' ? 'providers' : 'users', id), {
          accountStatus: status,
          updatedAt: serverTimestamp(),
        });
        pushToast({
          title: `Account ${status}`,
          variant: status === 'suspended' ? 'warning' : 'success',
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [pushToast]
  );

  const adminUpdateReport = useCallback(
    async (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => {
      try {
        await updateDoc(doc(db, 'reports', reportId), {
          status,
          ...(resolutionNote ? { resolutionNote: resolutionNote.slice(0, 500) } : {}),
          updatedAt: serverTimestamp(),
        });
        pushToast({ title: `Report marked ${status}`, variant: 'success' });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
      }
    },
    [pushToast]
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
    allUsers,
    bookings,
    conversations,
    activeMessages,
    paymentRequests,
    notifications,
    swipes,
    reports,
    providerReviews,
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
    exploreSearchQuery,
    exploreCategoryFilter,
    bookingModalProviderId,
    reportTarget,
    emergencyModalOpen,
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
    signInWithGoogle,
    completeOnboarding,
    setAdminMode,
    logout,
    seedNairobiSampleData,
    toggleSaveProvider,
    viewProviderProfile,
    recordSwipe,
    updateClientProfile,
    submitBookingRequest,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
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
    requestChatPayment,
    payEscrowPaymentRequest,
    declinePaymentRequest,
    releaseEscrowPayment,
    markConversationRead,
    toggleBlockConversation,
    unblockAccount,
    markNotificationRead,
    markAllNotificationsRead,
    submitSafetyReport,
    adminSetProviderVerification,
    adminToggleProviderFeatured,
    adminSetAccountStatus,
    adminUpdateReport,
  };

  return <CherryContext.Provider value={value}>{children}</CherryContext.Provider>;
}

export function useCherry(): CherryContextValue {
  const ctx = useContext(CherryContext);
  if (!ctx) throw new Error('useCherry must be used inside CherryProvider');
  return ctx;
}
