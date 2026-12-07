import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
  Message,
  PaymentMethod,
  PersistedState,
  ProviderPhoto,
  ProviderProfile,
  ProviderRoute,
  ProviderService,
  SafetyReport,
  ToastItem,
  Transaction,
  UserRole,
  VerificationStatus,
} from '../types';
import { createSeedState } from '../services/seedData';
import { storageService } from '../services/storageService';
import { generateId, generateRefCode, getPrimaryPhoto } from '../utils/format';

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
  state: PersistedState;
  activeClient: ClientProfile;
  activeProvider: ProviderProfile;
  // Navigation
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
  roleSwitcherOpen: boolean;
  toasts: ToastItem[];
  // Unread badges
  unreadClientMessages: number;
  unreadProviderMessages: number;
  unreadClientNotifications: number;
  unreadProviderNotifications: number;
  pendingProviderRequestsCount: number;
  pendingAdminVerificationsCount: number;
  openAdminReportsCount: number;
  // Navigation actions
  navigateClient: (route: ClientRoute, options?: { providerId?: string; search?: string; category?: string; conversationId?: string }) => void;
  navigateProvider: (route: ProviderRoute, options?: { conversationId?: string }) => void;
  navigateAdmin: (route: AdminRoute) => void;
  setExploreSearchQuery: (q: string) => void;
  setExploreCategoryFilter: (cat: string) => void;
  setActiveConversationId: (id: string | null) => void;
  setSelectedLocation: (loc: string) => void;
  openBookingModal: (providerId: string) => void;
  closeBookingModal: () => void;
  openReportModal: (target: ReportTarget) => void;
  closeReportModal: () => void;
  setEmergencyModalOpen: (open: boolean) => void;
  setRoleSwitcherOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Auth & Role actions
  enterDemoRole: (role: UserRole, providerId?: string) => void;
  loginWithCredentials: (email: string, role?: UserRole) => void;
  registerAccount: (payload: {
    displayName: string;
    email: string;
    role: 'client' | 'provider';
    neighborhood: string;
    age: number;
    bio?: string;
  }) => void;
  switchRole: (role: UserRole, providerId?: string) => void;
  logout: () => void;
  resetDemoData: () => void;
  // Client actions
  toggleSaveProvider: (providerId: string) => void;
  viewProviderProfile: (providerId: string) => void;
  updateClientProfile: (patch: Partial<ClientProfile>) => void;
  addPaymentMethod: (method: Omit<PaymentMethod, 'id'>) => void;
  removePaymentMethod: (id: string) => void;
  setDefaultPaymentMethod: (id: string) => void;
  submitBookingRequest: (input: CreateBookingInput) => Booking | null;
  cancelBooking: (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => void;
  toggleLocationConsent: (bookingId: string, party: 'client' | 'provider') => void;
  submitReview: (bookingId: string, rating: number, comment: string) => void;
  // Provider actions
  setActiveProviderAccount: (providerId: string) => void;
  toggleProviderOnline: (providerId?: string) => void;
  updateProviderProfile: (patch: Partial<ProviderProfile>, providerId?: string) => void;
  addProviderPhoto: (photo: Omit<ProviderPhoto, 'id'>) => void;
  removeProviderPhoto: (photoId: string) => void;
  setPrimaryProviderPhoto: (photoId: string) => void;
  upsertProviderService: (service: Omit<ProviderService, 'id'> & { id?: string }) => void;
  removeProviderService: (serviceId: string) => void;
  updateProviderAvailability: (availability: AvailabilityDay[]) => void;
  acceptBookingRequest: (bookingId: string) => void;
  rejectBookingRequest: (bookingId: string, reason?: string) => void;
  updateBookingStatus: (bookingId: string, nextStatus: BookingStatus) => void;
  // Messaging
  startOrOpenConversation: (providerId: string, initialPrompt?: string) => string;
  sendMessage: (conversationId: string, text: string) => void;
  markConversationRead: (conversationId: string) => void;
  toggleBlockConversation: (conversationId: string) => void;
  unblockAccount: (targetId: string) => void;
  // Notifications
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: (role: 'client' | 'provider') => void;
  // Safety & Admin
  submitSafetyReport: (input: {
    targetType: SafetyReport['targetType'];
    targetId: string;
    targetName: string;
    reason: string;
    details: string;
  }) => void;
  adminSetProviderVerification: (providerId: string, status: VerificationStatus) => void;
  adminToggleProviderFeatured: (providerId: string) => void;
  adminSetAccountStatus: (type: 'client' | 'provider', id: string, status: AccountStatus) => void;
  adminUpdateReport: (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => void;
}

const CherryContext = createContext<CherryContextValue | null>(null);

export function CherryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(() =>
    storageService.load(createSeedState)
  );

  const [clientRoute, setClientRoute] = useState<ClientRoute>('home');
  const [providerRoute, setProviderRoute] = useState<ProviderRoute>('dashboard');
  const [adminRoute, setAdminRoute] = useState<AdminRoute>('overview');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>('prv_valeria');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [exploreSearchQuery, setExploreSearchQuery] = useState('');
  const [exploreCategoryFilter, setExploreCategoryFilter] = useState('All');
  const [bookingModalProviderId, setBookingModalProviderId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [roleSwitcherOpen, setRoleSwitcherOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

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

  // Persist state on change
  useEffect(() => {
    const ok = storageService.save(state);
    if (!ok) {
      pushToast({
        title: 'Local storage limit reached',
        description: 'Some large uploaded images may not persist after refresh.',
        variant: 'warning',
      });
    }
  }, [state, pushToast]);

  const activeClient = useMemo(
    () => state.clients.find((c) => c.id === state.activeClientId) ?? state.clients[0],
    [state.clients, state.activeClientId]
  );

  const activeProvider = useMemo(
    () => state.providers.find((p) => p.id === state.activeProviderId) ?? state.providers[0],
    [state.providers, state.activeProviderId]
  );

  // Live counters
  const unreadClientMessages = useMemo(
    () =>
      state.conversations
        .filter((c) => c.clientId === activeClient.id)
        .reduce((acc, c) => acc + c.unreadByClient, 0),
    [state.conversations, activeClient.id]
  );

  const unreadProviderMessages = useMemo(
    () =>
      state.conversations
        .filter((c) => c.providerId === activeProvider.id)
        .reduce((acc, c) => acc + c.unreadByProvider, 0),
    [state.conversations, activeProvider.id]
  );

  const unreadClientNotifications = useMemo(
    () =>
      state.notifications.filter(
        (n) => n.recipientRole === 'client' && n.recipientId === activeClient.id && !n.read
      ).length,
    [state.notifications, activeClient.id]
  );

  const unreadProviderNotifications = useMemo(
    () =>
      state.notifications.filter(
        (n) => n.recipientRole === 'provider' && n.recipientId === activeProvider.id && !n.read
      ).length,
    [state.notifications, activeProvider.id]
  );

  const pendingProviderRequestsCount = useMemo(
    () =>
      state.bookings.filter(
        (b) => b.providerId === activeProvider.id && b.status === 'pending'
      ).length,
    [state.bookings, activeProvider.id]
  );

  const pendingAdminVerificationsCount = useMemo(
    () => state.providers.filter((p) => p.verificationStatus === 'pending').length,
    [state.providers]
  );

  const openAdminReportsCount = useMemo(
    () => state.reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
    [state.reports]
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

  const setSelectedLocation = useCallback((loc: string) => {
    setState((prev) => ({ ...prev, selectedLocation: loc }));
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

  // Auth & Role actions
  const enterDemoRole = useCallback(
    (role: UserRole, providerId?: string) => {
      setState((prev) => ({
        ...prev,
        isAuthenticated: true,
        activeRole: role,
        activeProviderId: providerId ?? prev.activeProviderId,
      }));
      if (role === 'client') setClientRoute('home');
      if (role === 'provider') setProviderRoute('dashboard');
      if (role === 'admin') setAdminRoute('overview');
      setRoleSwitcherOpen(false);
      window.scrollTo({ top: 0 });
    },
    []
  );

  const loginWithCredentials = useCallback(
    (email: string, forcedRole?: UserRole) => {
      const normalized = email.trim().toLowerCase();
      setState((prev) => {
        const matchedProvider = prev.providers.find((p) => p.email.toLowerCase() === normalized);
        const matchedClient = prev.clients.find((c) => c.email.toLowerCase() === normalized);
        if (forcedRole === 'admin' || normalized.includes('admin')) {
          return { ...prev, isAuthenticated: true, activeRole: 'admin' };
        }
        if (matchedProvider && forcedRole !== 'client') {
          return {
            ...prev,
            isAuthenticated: true,
            activeRole: 'provider',
            activeProviderId: matchedProvider.id,
          };
        }
        if (matchedClient && forcedRole !== 'provider') {
          return {
            ...prev,
            isAuthenticated: true,
            activeRole: 'client',
            activeClientId: matchedClient.id,
          };
        }
        const role: UserRole = forcedRole ?? 'client';
        return { ...prev, isAuthenticated: true, activeRole: role };
      });
      pushToast({
        title: 'Welcome back to cherry',
        description: 'Signed in using local prototype session.',
        variant: 'success',
      });
    },
    [pushToast]
  );

  const registerAccount = useCallback(
    (payload: {
      displayName: string;
      email: string;
      role: 'client' | 'provider';
      neighborhood: string;
      age: number;
      bio?: string;
    }) => {
      const initials = payload.displayName
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0]?.toUpperCase())
        .slice(0, 2)
        .join('') || 'CH';

      if (payload.role === 'client') {
        const newClient: ClientProfile = {
          id: generateId('cli'),
          displayName: payload.displayName.trim(),
          email: payload.email.trim(),
          phone: '+1 (305) 555-0100',
          ageConfirmed: true,
          initials,
          neighborhood: payload.neighborhood,
          city: 'Miami, FL',
          bio: payload.bio?.trim() || 'Verified adult member exploring Miami dining and cultural companionship.',
          memberSince: 'Dec 2026',
          isVerified: true,
          accountStatus: 'active',
          savedProviderIds: ['prv_valeria'],
          recentlyViewedIds: ['prv_valeria', 'prv_camille'],
          blockedIds: [],
          paymentMethods: [],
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
        };
        setState((prev) => ({
          ...prev,
          isAuthenticated: true,
          activeRole: 'client',
          activeClientId: newClient.id,
          clients: [newClient, ...prev.clients],
        }));
        setClientRoute('home');
      } else {
        const newProvider: ProviderProfile = {
          id: generateId('prv'),
          displayName: payload.displayName.trim(),
          age: Math.max(18, payload.age),
          email: payload.email.trim(),
          headline: 'Miami luxury dining & private event companion',
          shortBio:
            payload.bio?.trim() ||
            'New verified-pending member accepting curated fine dining and cultural event inquiries.',
          fullBio:
            payload.bio?.trim() ||
            'Welcome to my Cherry profile. Complete your biography, upload editorial portraits, and set your weekly availability in the Profile section to begin receiving requests.',
          neighborhood: payload.neighborhood,
          city: 'Miami, FL',
          distanceMiles: 2.0,
          approxCoords: { x: 52, y: 48 },
          latLng: { lat: 25.79, lng: -80.17 },
          startingPrice: 400,
          rating: 5.0,
          reviewCount: 0,
          profileViews: 1,
          isOnline: true,
          availabilityLabel: 'Available today',
          isFeatured: false,
          verificationStatus: 'pending',
          accountStatus: 'active',
          joinedDate: 'Dec 2026',
          responseTime: 'New member',
          languages: ['English'],
          serviceAreas: [payload.neighborhood, 'Brickell', 'South Beach'],
          durations: [2, 3, 4],
          boundaries: [
            'Platonic social companionship and event hosting only',
            'First meetings in public luxury hospitality venues',
          ],
          categories: ['Fine Dining', 'Galas & Events'],
          photos: [],
          services: [
            {
              id: generateId('srv'),
              title: 'Fine Dining Evening',
              category: 'Fine Dining',
              description: 'Relaxed, refined dinner companionship across Miami’s premier restaurants.',
              hourlyRate: 400,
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
          reviews: [],
          cancellationPolicy: 'Free cancellation up to 24 hours prior to engagement.',
        };
        setState((prev) => ({
          ...prev,
          isAuthenticated: true,
          activeRole: 'provider',
          activeProviderId: newProvider.id,
          providers: [newProvider, ...prev.providers],
          notifications: [
            {
              id: generateId('ntf'),
              recipientRole: 'provider',
              recipientId: newProvider.id,
              type: 'verification',
              title: 'Profile verification queued',
              body: 'Your identity verification application is pending review in the Admin Console.',
              timestamp: new Date().toISOString(),
              read: false,
            },
            ...prev.notifications,
          ],
        }));
        setProviderRoute('profile');
      }
      pushToast({
        title: 'Account created',
        description: `Signed in as ${payload.displayName} (${payload.role}).`,
        variant: 'success',
      });
    },
    [pushToast]
  );

  const switchRole = useCallback(
    (role: UserRole, providerId?: string) => {
      setState((prev) => ({
        ...prev,
        isAuthenticated: true,
        activeRole: role,
        activeProviderId: providerId ?? prev.activeProviderId,
      }));
      setActiveConversationId(null);
      setRoleSwitcherOpen(false);
      if (role === 'client') setClientRoute('home');
      if (role === 'provider') setProviderRoute('dashboard');
      if (role === 'admin') setAdminRoute('overview');
      const label =
        role === 'client'
          ? 'Client view'
          : role === 'provider'
          ? 'Provider portal'
          : 'Admin console';
      pushToast({ title: `Switched to ${label}`, variant: 'info' });
      window.scrollTo({ top: 0 });
    },
    [pushToast]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    setRoleSwitcherOpen(false);
    pushToast({ title: 'Signed out', variant: 'info' });
  }, [pushToast]);

  const resetDemoData = useCallback(() => {
    storageService.clear();
    const fresh = createSeedState();
    setState({ ...fresh, isAuthenticated: true, activeRole: state.activeRole });
    pushToast({
      title: 'Demo data reset',
      description: 'Restored original sample providers, bookings, and messages.',
      variant: 'info',
    });
  }, [pushToast, state.activeRole]);

  // Client actions
  const toggleSaveProvider = useCallback(
    (providerId: string) => {
      let savedNow = false;
      setState((prev) => {
        const clients = prev.clients.map((c) => {
          if (c.id !== prev.activeClientId) return c;
          const exists = c.savedProviderIds.includes(providerId);
          savedNow = !exists;
          return {
            ...c,
            savedProviderIds: exists
              ? c.savedProviderIds.filter((id) => id !== providerId)
              : [providerId, ...c.savedProviderIds],
          };
        });
        return { ...prev, clients };
      });
      pushToast({
        title: savedNow ? 'Saved to favorites' : 'Removed from favorites',
        variant: 'info',
      });
    },
    [pushToast]
  );

  const viewProviderProfile = useCallback((providerId: string) => {
    setSelectedProviderId(providerId);
    setClientRoute('provider-detail');
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === prev.activeClientId
          ? {
              ...c,
              recentlyViewedIds: [
                providerId,
                ...c.recentlyViewedIds.filter((id) => id !== providerId),
              ].slice(0, 6),
            }
          : c
      ),
      providers: prev.providers.map((p) =>
        p.id === providerId ? { ...p, profileViews: p.profileViews + 1 } : p
      ),
    }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const updateClientProfile = useCallback(
    (patch: Partial<ClientProfile>) => {
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === prev.activeClientId ? { ...c, ...patch } : c
        ),
      }));
      pushToast({ title: 'Profile settings saved', variant: 'success' });
    },
    [pushToast]
  );

  const addPaymentMethod = useCallback(
    (method: Omit<PaymentMethod, 'id'>) => {
      const newPm: PaymentMethod = { ...method, id: generateId('pm') };
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) => {
          if (c.id !== prev.activeClientId) return c;
          const existing = method.isDefault
            ? c.paymentMethods.map((m) => ({ ...m, isDefault: false }))
            : c.paymentMethods;
          return { ...c, paymentMethods: [newPm, ...existing] };
        }),
      }));
      pushToast({
        title: 'Simulated card added',
        description: `${method.brand} ending in ${method.last4} (prototype only).`,
        variant: 'success',
      });
    },
    [pushToast]
  );

  const removePaymentMethod = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === prev.activeClientId
            ? { ...c, paymentMethods: c.paymentMethods.filter((m) => m.id !== id) }
            : c
        ),
      }));
      pushToast({ title: 'Payment method removed', variant: 'info' });
    },
    [pushToast]
  );

  const setDefaultPaymentMethod = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === prev.activeClientId
          ? {
              ...c,
              paymentMethods: c.paymentMethods.map((m) => ({
                ...m,
                isDefault: m.id === id,
              })),
            }
          : c
      ),
    }));
  }, []);

  const submitBookingRequest = useCallback(
    (input: CreateBookingInput): Booking | null => {
      const provider = state.providers.find((p) => p.id === input.providerId);
      const client = state.clients.find((c) => c.id === state.activeClientId);
      const service = provider?.services.find((s) => s.id === input.serviceId);
      if (!provider || !client || !service) return null;

      const subtotal = service.hourlyRate * input.durationHours;
      const platformFee = Math.round(subtotal * 0.12);
      const totalAmount = subtotal + platformFee;
      const providerPayout = Math.round(subtotal * 0.9);
      const nowIso = new Date().toISOString();

      const newBooking: Booking = {
        id: generateId('bk'),
        referenceCode: generateRefCode(),
        clientId: client.id,
        clientName: client.displayName,
        clientInitials: client.initials,
        clientAvatar: client.avatarUrl,
        providerId: provider.id,
        providerName: provider.displayName,
        providerPhoto: getPrimaryPhoto(provider),
        providerNeighborhood: provider.neighborhood,
        serviceId: service.id,
        serviceTitle: service.title,
        date: input.date,
        time: input.time,
        durationHours: input.durationHours,
        hourlyRate: service.hourlyRate,
        subtotal,
        platformFee,
        totalAmount,
        providerPayout,
        meetingArrangement: input.meetingArrangement,
        venueNotes: input.venueNotes.trim() || `${provider.neighborhood} — Public hospitality venue`,
        clientNotes: input.clientNotes.trim(),
        status: 'pending',
        locationSharing: { clientConsent: false, providerConsent: false },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const providerNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'provider',
        recipientId: provider.id,
        type: 'booking_request',
        title: `New booking request from ${client.displayName}`,
        body: `${service.title} · ${input.durationHours} hrs · $${providerPayout.toLocaleString()} simulated payout.`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: newBooking.id,
      };

      const clientNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'client',
        recipientId: client.id,
        type: 'booking_request',
        title: `Request sent to ${provider.displayName}`,
        body: `Reference ${newBooking.referenceCode} is pending review. Switch to Provider view to accept or decline.`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: newBooking.id,
      };

      setState((prev) => {
        let conv = prev.conversations.find(
          (c) => c.clientId === client.id && c.providerId === provider.id
        );
        const convId = conv?.id ?? generateId('conv');
        const msgText = `Submitted booking request ${newBooking.referenceCode}: ${service.title} (${input.durationHours} hrs on ${input.date} at ${input.time}).${input.clientNotes ? ` Note: "${input.clientNotes.trim()}"` : ''}`;
        const sysMsg: Message = {
          id: generateId('msg'),
          conversationId: convId,
          senderId: client.id,
          senderRole: 'client',
          text: msgText,
          timestamp: nowIso,
          read: false,
          bookingRef: newBooking.referenceCode,
        };
        const updatedConversations: Conversation[] = conv
          ? prev.conversations.map((c) =>
              c.id === convId
                ? {
                    ...c,
                    lastMessageText: msgText,
                    lastMessageAt: nowIso,
                    unreadByProvider: c.unreadByProvider + 1,
                  }
                : c
            )
          : [
              {
                id: convId,
                clientId: client.id,
                clientName: client.displayName,
                clientInitials: client.initials,
                providerId: provider.id,
                providerName: provider.displayName,
                providerPhoto: getPrimaryPhoto(provider),
                providerNeighborhood: provider.neighborhood,
                lastMessageText: msgText,
                lastMessageAt: nowIso,
                unreadByClient: 0,
                unreadByProvider: 1,
              },
              ...prev.conversations,
            ];

        return {
          ...prev,
          bookings: [newBooking, ...prev.bookings],
          notifications: [providerNotif, clientNotif, ...prev.notifications],
          conversations: updatedConversations,
          messages: [...prev.messages, sysMsg],
        };
      });

      pushToast({
        title: 'Booking request submitted',
        description: `${newBooking.referenceCode} sent to ${provider.displayName}.`,
        variant: 'success',
      });

      return newBooking;
    },
    [state.providers, state.clients, state.activeClientId, pushToast]
  );

  const acceptBookingRequest = useCallback(
    (bookingId: string) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const nowIso = new Date().toISOString();

      const clientNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'client',
        recipientId: target.clientId,
        type: 'booking_accepted',
        title: `${target.providerName} accepted your request`,
        body: `${target.serviceTitle} (${target.referenceCode}) is now confirmed for ${target.date}.`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: target.id,
      };

      const providerNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'provider',
        recipientId: target.providerId,
        type: 'booking_confirmed',
        title: `Booking confirmed (${target.referenceCode})`,
        body: `Added to your upcoming schedule with ${target.clientName}.`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: target.id,
      };

      const newTx: Transaction = {
        id: generateId('tx'),
        bookingId: target.id,
        referenceCode: target.referenceCode,
        providerId: target.providerId,
        clientName: target.clientName,
        serviceTitle: target.serviceTitle,
        date: target.date,
        grossAmount: target.subtotal,
        platformFee: target.subtotal - target.providerPayout,
        netPayout: target.providerPayout,
        status: 'pending',
        isSimulated: true,
      };

      setState((prev) => {
        const conv = prev.conversations.find(
          (c) => c.clientId === target.clientId && c.providerId === target.providerId
        );
        const sysText = `Accepted and confirmed booking ${target.referenceCode}. Looking forward to seeing you!`;
        const extraMsg: Message[] = conv
          ? [
              {
                id: generateId('msg'),
                conversationId: conv.id,
                senderId: target.providerId,
                senderRole: 'provider',
                text: sysText,
                timestamp: nowIso,
                read: false,
                bookingRef: target.referenceCode,
              },
            ]
          : [];
        const txExists = prev.transactions.some((t) => t.bookingId === target.id);

        return {
          ...prev,
          bookings: prev.bookings.map((b) =>
            b.id === bookingId ? { ...b, status: 'confirmed', updatedAt: nowIso } : b
          ),
          notifications: [clientNotif, providerNotif, ...prev.notifications],
          transactions: txExists ? prev.transactions : [newTx, ...prev.transactions],
          conversations: conv
            ? prev.conversations.map((c) =>
                c.id === conv.id
                  ? {
                      ...c,
                      lastMessageText: sysText,
                      lastMessageAt: nowIso,
                      unreadByClient: c.unreadByClient + 1,
                    }
                  : c
              )
            : prev.conversations,
          messages: [...prev.messages, ...extraMsg],
        };
      });

      pushToast({
        title: 'Request accepted',
        description: `${target.clientName} has been notified and booking moved to Upcoming.`,
        variant: 'success',
      });
    },
    [state.bookings, pushToast]
  );

  const rejectBookingRequest = useCallback(
    (bookingId: string, reason?: string) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const cleanedReason = reason?.trim() || 'Unavailable for the requested time window.';

      const clientNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'client',
        recipientId: target.clientId,
        type: 'booking_rejected',
        title: `Request declined by ${target.providerName}`,
        body: `${target.referenceCode}: ${cleanedReason}`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: target.id,
      };

      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? { ...b, status: 'rejected', rejectionReason: cleanedReason, updatedAt: nowIso }
            : b
        ),
        notifications: [clientNotif, ...prev.notifications],
      }));

      pushToast({
        title: 'Request declined',
        description: `${target.clientName} has been notified.`,
        variant: 'info',
      });
    },
    [state.bookings, pushToast]
  );

  const updateBookingStatus = useCallback(
    (bookingId: string, nextStatus: BookingStatus) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const nowIso = new Date().toISOString();

      const clientNotif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: 'client',
        recipientId: target.clientId,
        type: nextStatus === 'completed' ? 'booking_completed' : 'booking_confirmed',
        title: `Booking ${target.referenceCode} updated`,
        body: `Status changed to ${nextStatus.replace('_', ' ')} by ${target.providerName}.`,
        timestamp: nowIso,
        read: false,
        relatedBookingId: target.id,
      };

      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, status: nextStatus, updatedAt: nowIso } : b
        ),
        transactions:
          nextStatus === 'completed'
            ? prev.transactions.map((t) =>
                t.bookingId === bookingId ? { ...t, status: 'completed' } : t
              )
            : prev.transactions,
        notifications: [clientNotif, ...prev.notifications],
      }));

      pushToast({
        title: 'Booking status updated',
        description: `${target.referenceCode} is now ${nextStatus.replace('_', ' ')}.`,
        variant: 'success',
      });
    },
    [state.bookings, pushToast]
  );

  const cancelBooking = useCallback(
    (bookingId: string, reason: string, by: 'client' | 'provider' | 'admin') => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      const note = reason.trim() || `Cancelled by ${by}.`;

      const notifs: AppNotification[] = [];
      if (by !== 'provider') {
        notifs.push({
          id: generateId('ntf'),
          recipientRole: 'provider',
          recipientId: target.providerId,
          type: 'booking_cancelled',
          title: `Booking cancelled (${target.referenceCode})`,
          body: `${target.clientName} cancelled ${target.serviceTitle}. Reason: ${note}`,
          timestamp: nowIso,
          read: false,
          relatedBookingId: target.id,
        });
      }
      if (by !== 'client') {
        notifs.push({
          id: generateId('ntf'),
          recipientRole: 'client',
          recipientId: target.clientId,
          type: 'booking_cancelled',
          title: `Booking cancelled (${target.referenceCode})`,
          body: `${target.serviceTitle} was cancelled. Reason: ${note}`,
          timestamp: nowIso,
          read: false,
          relatedBookingId: target.id,
        });
      }

      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                status: 'cancelled',
                cancellationReason: note,
                cancelledBy: by,
                locationSharing: { clientConsent: false, providerConsent: false },
                updatedAt: nowIso,
              }
            : b
        ),
        transactions: prev.transactions.map((t) =>
          t.bookingId === bookingId && t.status === 'pending' ? { ...t, status: 'refunded' } : t
        ),
        notifications: [...notifs, ...prev.notifications],
      }));

      pushToast({
        title: 'Booking cancelled',
        description: `${target.referenceCode} has been moved to Cancelled.`,
        variant: 'warning',
      });
    },
    [state.bookings, pushToast]
  );

  const toggleLocationConsent = useCallback(
    (bookingId: string, party: 'client' | 'provider') => {
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) => {
          if (b.id !== bookingId) return b;
          const next = {
            ...b.locationSharing,
            clientConsent:
              party === 'client' ? !b.locationSharing.clientConsent : b.locationSharing.clientConsent,
            providerConsent:
              party === 'provider'
                ? !b.locationSharing.providerConsent
                : b.locationSharing.providerConsent,
            lastUpdated: nowIso,
          };
          return { ...b, locationSharing: next };
        }),
      }));
      pushToast({
        title: 'Location sharing preference updated',
        description: 'Live arrival pins only activate when both parties consent.',
        variant: 'info',
      });
    },
    [pushToast]
  );

  const submitReview = useCallback(
    (bookingId: string, rating: number, comment: string) => {
      const target = state.bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const newReview = {
        id: generateId('rev'),
        clientId: target.clientId,
        clientName: `${target.clientName.split(' ')[0]} ${target.clientName.split(' ')[1]?.[0] ?? ''}.`.trim(),
        rating,
        date: 'Dec 2026',
        comment: comment.trim(),
        serviceTitle: target.serviceTitle,
        verifiedBooking: true,
      };
      setState((prev) => ({
        ...prev,
        bookings: prev.bookings.map((b) =>
          b.id === bookingId ? { ...b, reviewSubmitted: true } : b
        ),
        providers: prev.providers.map((p) => {
          if (p.id !== target.providerId) return p;
          const nextReviews = [newReview, ...p.reviews];
          const nextCount = p.reviewCount + 1;
          const nextRating = Number(
            ((p.rating * p.reviewCount + rating) / nextCount).toFixed(2)
          );
          return {
            ...p,
            reviews: nextReviews,
            reviewCount: nextCount,
            rating: nextRating,
          };
        }),
      }));
      pushToast({
        title: 'Review published',
        description: `Thank you for leaving verified feedback for ${target.providerName}.`,
        variant: 'success',
      });
    },
    [state.bookings, pushToast]
  );

  // Provider actions
  const setActiveProviderAccount = useCallback((providerId: string) => {
    setState((prev) => ({ ...prev, activeProviderId: providerId }));
    setActiveConversationId(null);
  }, []);

  const toggleProviderOnline = useCallback(
    (providerId?: string) => {
      const targetId = providerId ?? state.activeProviderId;
      let nextOnline = false;
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== targetId) return p;
          nextOnline = !p.isOnline;
          return {
            ...p,
            isOnline: nextOnline,
            availabilityLabel: nextOnline ? 'Available now' : 'Currently offline',
          };
        }),
      }));
      pushToast({
        title: nextOnline ? 'You are now online' : 'You are now offline',
        description: nextOnline
          ? 'Your profile appears in active Miami availability filters.'
          : 'Clients can still send advance inquiries.',
        variant: 'info',
      });
    },
    [state.activeProviderId, pushToast]
  );

  const updateProviderProfile = useCallback(
    (patch: Partial<ProviderProfile>, providerId?: string) => {
      const targetId = providerId ?? state.activeProviderId;
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== targetId) return p;
          const merged = { ...p, ...patch };
          const minPrice = merged.services.length
            ? Math.min(...merged.services.map((s) => s.hourlyRate))
            : merged.startingPrice;
          return { ...merged, startingPrice: minPrice };
        }),
      }));
      pushToast({ title: 'Provider profile updated', variant: 'success' });
    },
    [state.activeProviderId, pushToast]
  );

  const addProviderPhoto = useCallback(
    (photo: Omit<ProviderPhoto, 'id'>) => {
      const newPhoto: ProviderPhoto = { ...photo, id: generateId('ph') };
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== prev.activeProviderId) return p;
          const makePrimary = photo.isPrimary || p.photos.length === 0;
          const existing = makePrimary
            ? p.photos.map((ph) => ({ ...ph, isPrimary: false }))
            : p.photos;
          return {
            ...p,
            isDiscreetPortfolio: false,
            photos: [...existing, { ...newPhoto, isPrimary: makePrimary }],
          };
        }),
      }));
      pushToast({ title: 'Photo uploaded to gallery', variant: 'success' });
    },
    [pushToast]
  );

  const removeProviderPhoto = useCallback(
    (photoId: string) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== prev.activeProviderId) return p;
          const filtered = p.photos.filter((ph) => ph.id !== photoId);
          if (filtered.length > 0 && !filtered.some((ph) => ph.isPrimary)) {
            filtered[0] = { ...filtered[0], isPrimary: true };
          }
          return { ...p, photos: filtered };
        }),
      }));
      pushToast({ title: 'Photo removed', variant: 'info' });
    },
    [pushToast]
  );

  const setPrimaryProviderPhoto = useCallback(
    (photoId: string) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) =>
          p.id === prev.activeProviderId
            ? {
                ...p,
                photos: p.photos.map((ph) => ({ ...ph, isPrimary: ph.id === photoId })),
              }
            : p
        ),
      }));
      pushToast({ title: 'Primary photo updated', variant: 'success' });
    },
    [pushToast]
  );

  const upsertProviderService = useCallback(
    (service: Omit<ProviderService, 'id'> & { id?: string }) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== prev.activeProviderId) return p;
          const nextServices = service.id
            ? p.services.map((s) => (s.id === service.id ? ({ ...service, id: service.id } as ProviderService) : s))
            : [...p.services, { ...service, id: generateId('srv') }];
          const minPrice = nextServices.length
            ? Math.min(...nextServices.map((s) => s.hourlyRate))
            : p.startingPrice;
          const cats = Array.from(new Set(nextServices.map((s) => s.category)));
          return { ...p, services: nextServices, startingPrice: minPrice, categories: cats };
        }),
      }));
      pushToast({
        title: service.id ? 'Service updated' : 'Service added',
        variant: 'success',
      });
    },
    [pushToast]
  );

  const removeProviderService = useCallback(
    (serviceId: string) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) => {
          if (p.id !== prev.activeProviderId) return p;
          const nextServices = p.services.filter((s) => s.id !== serviceId);
          const minPrice = nextServices.length
            ? Math.min(...nextServices.map((s) => s.hourlyRate))
            : p.startingPrice;
          return { ...p, services: nextServices, startingPrice: minPrice };
        }),
      }));
      pushToast({ title: 'Service removed', variant: 'info' });
    },
    [pushToast]
  );

  const updateProviderAvailability = useCallback(
    (availability: AvailabilityDay[]) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) =>
          p.id === prev.activeProviderId ? { ...p, availability } : p
        ),
      }));
    },
    []
  );

  // Messaging
  const startOrOpenConversation = useCallback(
    (providerId: string, initialPrompt?: string): string => {
      const existing = state.conversations.find(
        (c) => c.clientId === activeClient.id && c.providerId === providerId
      );
      if (existing) {
        setActiveConversationId(existing.id);
        setClientRoute('messages');
        if (initialPrompt) {
          const nowIso = new Date().toISOString();
          const msg: Message = {
            id: generateId('msg'),
            conversationId: existing.id,
            senderId: activeClient.id,
            senderRole: 'client',
            text: initialPrompt,
            timestamp: nowIso,
            read: false,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, msg],
            conversations: prev.conversations.map((c) =>
              c.id === existing.id
                ? { ...c, lastMessageText: initialPrompt, lastMessageAt: nowIso, unreadByProvider: c.unreadByProvider + 1 }
                : c
            ),
          }));
        }
        return existing.id;
      }

      const provider = state.providers.find((p) => p.id === providerId);
      const convId = generateId('conv');
      const nowIso = new Date().toISOString();
      const firstText = initialPrompt ?? `Started a private conversation with ${provider?.displayName ?? 'companion'}.`;

      const newConv: Conversation = {
        id: convId,
        clientId: activeClient.id,
        clientName: activeClient.displayName,
        clientInitials: activeClient.initials,
        providerId,
        providerName: provider?.displayName ?? 'Companion',
        providerPhoto: provider ? getPrimaryPhoto(provider) : undefined,
        providerNeighborhood: provider?.neighborhood ?? 'Miami',
        lastMessageText: firstText,
        lastMessageAt: nowIso,
        unreadByClient: 0,
        unreadByProvider: initialPrompt ? 1 : 0,
      };

      const initialMessages: Message[] = initialPrompt
        ? [
            {
              id: generateId('msg'),
              conversationId: convId,
              senderId: activeClient.id,
              senderRole: 'client',
              text: initialPrompt,
              timestamp: nowIso,
              read: false,
            },
          ]
        : [];

      setState((prev) => ({
        ...prev,
        conversations: [newConv, ...prev.conversations],
        messages: [...prev.messages, ...initialMessages],
      }));
      setActiveConversationId(convId);
      setClientRoute('messages');
      return convId;
    },
    [state.conversations, state.providers, activeClient]
  );

  const sendMessage = useCallback(
    (conversationId: string, text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const conv = state.conversations.find((c) => c.id === conversationId);
      if (!conv || conv.isBlocked) return;

      const senderRole: 'client' | 'provider' =
        state.activeRole === 'provider' ? 'provider' : 'client';
      const senderId = senderRole === 'client' ? activeClient.id : activeProvider.id;
      const nowIso = new Date().toISOString();

      const msg: Message = {
        id: generateId('msg'),
        conversationId,
        senderId,
        senderRole,
        text: cleaned,
        timestamp: nowIso,
        read: false,
      };

      const notif: AppNotification = {
        id: generateId('ntf'),
        recipientRole: senderRole === 'client' ? 'provider' : 'client',
        recipientId: senderRole === 'client' ? conv.providerId : conv.clientId,
        type: 'message',
        title: `New message from ${senderRole === 'client' ? conv.clientName : conv.providerName}`,
        body: `“${cleaned.slice(0, 90)}${cleaned.length > 90 ? '…' : ''}”`,
        timestamp: nowIso,
        read: false,
        relatedConversationId: conversationId,
      };

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, msg],
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? {
                ...c,
                lastMessageText: cleaned,
                lastMessageAt: nowIso,
                unreadByClient: senderRole === 'provider' ? c.unreadByClient + 1 : 0,
                unreadByProvider: senderRole === 'client' ? c.unreadByProvider + 1 : 0,
              }
            : c
        ),
        notifications: [notif, ...prev.notifications],
      }));
    },
    [state.conversations, state.activeRole, activeClient.id, activeProvider.id]
  );

  const markConversationRead = useCallback(
    (conversationId: string) => {
      const role = state.activeRole;
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          if (role === 'client' && c.unreadByClient > 0) return { ...c, unreadByClient: 0 };
          if (role === 'provider' && c.unreadByProvider > 0) return { ...c, unreadByProvider: 0 };
          return c;
        }),
        messages: prev.messages.map((m) =>
          m.conversationId === conversationId && m.senderRole !== role ? { ...m, read: true } : m
        ),
      }));
    },
    [state.activeRole]
  );

  const toggleBlockConversation = useCallback(
    (conversationId: string) => {
      const conv = state.conversations.find((c) => c.id === conversationId);
      if (!conv) return;
      const by: 'client' | 'provider' = state.activeRole === 'provider' ? 'provider' : 'client';
      const nextBlocked = !conv.isBlocked;
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === conversationId
            ? { ...c, isBlocked: nextBlocked, blockedBy: nextBlocked ? by : undefined }
            : c
        ),
        clients:
          by === 'client'
            ? prev.clients.map((cl) =>
                cl.id === prev.activeClientId
                  ? {
                      ...cl,
                      blockedIds: nextBlocked
                        ? Array.from(new Set([...cl.blockedIds, conv.providerId]))
                        : cl.blockedIds.filter((id) => id !== conv.providerId),
                    }
                  : cl
              )
            : prev.clients,
      }));
      pushToast({
        title: nextBlocked ? 'Account blocked' : 'Account unblocked',
        description: nextBlocked
          ? 'No further messages can be exchanged in this thread.'
          : 'Messaging restored for this conversation.',
        variant: nextBlocked ? 'warning' : 'info',
      });
    },
    [state.conversations, state.activeRole, pushToast]
  );

  const unblockAccount = useCallback(
    (targetId: string) => {
      setState((prev) => ({
        ...prev,
        clients: prev.clients.map((c) =>
          c.id === prev.activeClientId
            ? { ...c, blockedIds: c.blockedIds.filter((id) => id !== targetId) }
            : c
        ),
        conversations: prev.conversations.map((conv) =>
          conv.clientId === prev.activeClientId && conv.providerId === targetId
            ? { ...conv, isBlocked: false, blockedBy: undefined }
            : conv
        ),
      }));
      pushToast({ title: 'Account unblocked', variant: 'info' });
    },
    [pushToast]
  );

  // Notifications
  const markNotificationRead = useCallback((notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(
    (role: 'client' | 'provider') => {
      const targetId = role === 'client' ? activeClient.id : activeProvider.id;
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.recipientRole === role && n.recipientId === targetId ? { ...n, read: true } : n
        ),
      }));
      pushToast({ title: 'All notifications marked read', variant: 'info' });
    },
    [activeClient.id, activeProvider.id, pushToast]
  );

  // Safety & Admin
  const submitSafetyReport = useCallback(
    (input: {
      targetType: SafetyReport['targetType'];
      targetId: string;
      targetName: string;
      reason: string;
      details: string;
    }) => {
      const reporterRole: 'client' | 'provider' =
        state.activeRole === 'provider' ? 'provider' : 'client';
      const reporterName =
        reporterRole === 'client' ? activeClient.displayName : activeProvider.displayName;
      const report: SafetyReport = {
        id: generateId('rpt'),
        reporterRole,
        reporterName,
        ...input,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, reports: [report, ...prev.reports] }));
      setReportTarget(null);
      pushToast({
        title: 'Report submitted to Trust & Safety',
        description: 'Visible immediately inside the Admin moderation queue.',
        variant: 'success',
      });
    },
    [state.activeRole, activeClient.displayName, activeProvider.displayName, pushToast]
  );

  const adminSetProviderVerification = useCallback(
    (providerId: string, status: VerificationStatus) => {
      const target = state.providers.find((p) => p.id === providerId);
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) =>
          p.id === providerId ? { ...p, verificationStatus: status } : p
        ),
        notifications: target
          ? [
              {
                id: generateId('ntf'),
                recipientRole: 'provider',
                recipientId: providerId,
                type: 'verification',
                title:
                  status === 'verified'
                    ? 'Identity verification approved'
                    : status === 'rejected'
                    ? 'Verification requires resubmission'
                    : 'Verification status updated',
                body:
                  status === 'verified'
                    ? 'Your verified badge is now displayed across discovery and booking screens.'
                    : 'Please contact Trust & Safety or update your profile details.',
                timestamp: nowIso,
                read: false,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      pushToast({
        title: `Provider marked ${status}`,
        description: target ? `${target.displayName}'s badge has been updated.` : undefined,
        variant: 'success',
      });
    },
    [state.providers, pushToast]
  );

  const adminToggleProviderFeatured = useCallback(
    (providerId: string) => {
      setState((prev) => ({
        ...prev,
        providers: prev.providers.map((p) =>
          p.id === providerId ? { ...p, isFeatured: !p.isFeatured } : p
        ),
      }));
      pushToast({ title: 'Featured placement updated', variant: 'info' });
    },
    [pushToast]
  );

  const adminSetAccountStatus = useCallback(
    (type: 'client' | 'provider', id: string, status: AccountStatus) => {
      setState((prev) => ({
        ...prev,
        clients:
          type === 'client'
            ? prev.clients.map((c) => (c.id === id ? { ...c, accountStatus: status } : c))
            : prev.clients,
        providers:
          type === 'provider'
            ? prev.providers.map((p) =>
                p.id === id
                  ? { ...p, accountStatus: status, isOnline: status === 'active' ? p.isOnline : false }
                  : p
              )
            : prev.providers,
      }));
      pushToast({
        title: status === 'suspended' ? 'Account suspended' : 'Account reinstated',
        variant: status === 'suspended' ? 'warning' : 'success',
      });
    },
    [pushToast]
  );

  const adminUpdateReport = useCallback(
    (reportId: string, status: SafetyReport['status'], resolutionNote?: string) => {
      setState((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? { ...r, status, resolutionNote: resolutionNote ?? r.resolutionNote }
            : r
        ),
      }));
      pushToast({ title: `Report marked ${status}`, variant: 'success' });
    },
    [pushToast]
  );

  const value: CherryContextValue = {
    state,
    activeClient,
    activeProvider,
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
    roleSwitcherOpen,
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
    setSelectedLocation,
    openBookingModal,
    closeBookingModal,
    openReportModal,
    closeReportModal,
    setEmergencyModalOpen,
    setRoleSwitcherOpen,
    pushToast,
    dismissToast,
    enterDemoRole,
    loginWithCredentials,
    registerAccount,
    switchRole,
    logout,
    resetDemoData,
    toggleSaveProvider,
    viewProviderProfile,
    updateClientProfile,
    addPaymentMethod,
    removePaymentMethod,
    setDefaultPaymentMethod,
    submitBookingRequest,
    cancelBooking,
    toggleLocationConsent,
    submitReview,
    setActiveProviderAccount,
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
  if (!ctx) throw new Error('useCherry must be used within CherryProvider');
  return ctx;
}
