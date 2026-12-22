import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  CalendarCheck,
  ChevronDown,
  Coins,
  Compass,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCherry } from '../hooks/useCherry';
import { SafeImage } from '../components/SafeImage';
import { getPrimaryPhoto } from '../utils/format';
import { AdminRoute, ClientRoute, ProviderRoute } from '../types';

interface AppShellProps {
  children: React.ReactNode;
}

function SidebarSectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 pt-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-white/45">
      {children}
    </p>
  );
}

function SidebarNavItem({
  icon: Icon,
  label,
  active,
  badge,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-cherry-nav-item=""
      onClick={onClick}
      className={`group w-full flex items-center justify-between gap-2.5 px-3 h-11 rounded-[13px] text-sm leading-5 whitespace-nowrap ${
        active
          ? 'bg-[#C13F69] text-white font-semibold shadow-[0_4px_14px_rgba(193,63,105,0.3)]'
          : 'text-white/80 font-medium hover:bg-white/10 hover:text-white'
      }`}
    >
      <span className="flex items-center gap-3 min-w-0">
        <Icon
          data-cherry-nav-icon=""
          className={`w-[19px] h-[19px] shrink-0 ${active ? 'text-white' : 'text-white/70 group-hover:text-white'}`}
        />
        <span className="truncate">{label}</span>
      </span>
      {badge !== undefined && badge > 0 && (
        <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
          {badge}
        </span>
      )}
    </button>
  );
}

export function AppShell({ children }: AppShellProps) {
  const {
    activeRole,
    isSystemAdmin,
    setAdminMode,
    userAccount,
    activeProvider,
    currency,
    toggleCurrency,
    clientRoute,
    providerRoute,
    adminRoute,
    navigateClient,
    navigateProvider,
    navigateAdmin,
    unreadClientMessages,
    unreadProviderMessages,
    unreadClientNotifications,
    unreadProviderNotifications,
    pendingProviderRequestsCount,
    pendingAdminVerificationsCount,
    openAdminReportsCount,
    suspensionAppeals,
    setEmergencyModalOpen,
    requestSignOut,
  } = useCherry();

  const role = activeRole;

  const clientNav: Array<{ id: ClientRoute; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'messages', label: 'Messages', icon: MessageCircle, badge: unreadClientMessages },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const providerNav: Array<{ id: ProviderRoute; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'requests', label: 'Requests', icon: Inbox, badge: pendingProviderRequestsCount },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'earnings', label: 'Earnings', icon: Coins },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const adminNav: Array<{ id: AdminRoute; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'providers', label: 'Companions', icon: UserCheck, badge: pendingAdminVerificationsCount },
    { id: 'users', label: 'Clients', icon: Users },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'revenue', label: 'Revenue & Escrow', icon: Coins },
    { id: 'reports', label: 'Reports', icon: ShieldAlert, badge: openAdminReportsCount },
    { id: 'appeals', label: 'Suspension appeals', icon: Mail, badge: suspensionAppeals.filter((appeal) => appeal.status === 'submitted' || appeal.status === 'reviewing').length },
    { id: 'admins', label: 'Administrators', icon: UserPlus },
  ];

  const pageTitle = (() => {
    if (role === 'client') {
      const map: Record<ClientRoute, string> = {
        home: 'Nairobi home',
        explore: 'Discover nearby',
        'provider-detail': 'Companion profile',
        bookings: 'My bookings',
        messages: 'Messages',
        notifications: 'Notifications',
        profile: 'Account & settings',
      };
      return map[clientRoute];
    }
    if (role === 'provider') {
      const map: Record<ProviderRoute, string> = {
        dashboard: 'Companion dashboard',
        requests: 'Incoming requests',
        bookings: 'Booking management',
        earnings: 'Earnings overview',
        profile: 'Profile & gallery',
        messages: 'Messages',
        notifications: 'Notifications',
      };
      return map[providerRoute];
    }
    const map: Record<AdminRoute, string> = {
      overview: 'Platform overview',
      providers: 'Companion verification',
      users: 'Member directory',
      bookings: 'All bookings',
      revenue: 'Revenue & escrow ledger',
      reports: 'Reports & disputes',
      appeals: 'Suspension appeals',
      admins: 'Administrator access',
    };
    return map[adminRoute];
  })();

  const unreadNotifs =
    role === 'client' ? unreadClientNotifications : role === 'provider' ? unreadProviderNotifications : 0;

  const isAdmin = role === 'admin';
  const isMessagesRoute =
    (role === 'client' && clientRoute === 'messages') ||
    (role === 'provider' && providerRoute === 'messages');

  const baseInnerHeightRef = useRef<number>(typeof window !== 'undefined' ? window.innerHeight : 0);
  const pageTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeResetTimerRef = useRef<number | null>(null);
  const [layoutShrankByKeyboard, setLayoutShrankByKeyboard] = useState(false);
  const [swipeEnterDirection, setSwipeEnterDirection] = useState<'left' | 'right' | null>(null);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setHeaderScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const handlePageTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (
      target.closest(
        'button, a, input, textarea, select, [role="button"], [role="dialog"], [data-cherry-no-swipe], [data-cherry-chat], .overflow-x-auto, canvas, .gm-style'
      )
    ) {
      pageTouchStartRef.current = null;
      return;
    }
    const touch = event.touches[0];
    pageTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handlePageTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = pageTouchStartRef.current;
    pageTouchStartRef.current = null;
    if (!start || isMessagesRoute || window.matchMedia('(min-width: 1024px)').matches) return;
    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 64 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    const routes: string[] = role === 'client'
      ? ['home', 'explore', 'bookings', 'messages', 'profile']
      : role === 'provider'
      ? ['dashboard', 'requests', 'bookings', 'earnings', 'profile']
      : ['overview', 'providers', 'users', 'bookings', 'revenue', 'reports', 'appeals', 'admins'];
    const currentRoute = role === 'client' && clientRoute === 'provider-detail' ? 'explore'
      : role === 'client' ? clientRoute
      : role === 'provider' ? providerRoute
      : adminRoute;
    const currentIndex = routes.indexOf(currentRoute);
    if (currentIndex < 0) return;
    const nextIndex = currentIndex + (deltaX < 0 ? 1 : -1);
    if (nextIndex < 0 || nextIndex >= routes.length) return;

    setSwipeEnterDirection(deltaX < 0 ? 'left' : 'right');
    if (swipeResetTimerRef.current !== null) window.clearTimeout(swipeResetTimerRef.current);
    swipeResetTimerRef.current = window.setTimeout(() => setSwipeEnterDirection(null), 360);
    const nextRoute = routes[nextIndex];
    if (role === 'client') navigateClient(nextRoute as ClientRoute);
    else if (role === 'provider') navigateProvider(nextRoute as ProviderRoute);
    else navigateAdmin(nextRoute as AdminRoute);
  };

  useEffect(() => () => {
    if (swipeResetTimerRef.current !== null) window.clearTimeout(swipeResetTimerRef.current);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    baseInnerHeightRef.current = Math.max(baseInnerHeightRef.current, window.innerHeight);

    const updateKeyboardState = () => {
      if (window.innerHeight > baseInnerHeightRef.current) {
        baseInnerHeightRef.current = window.innerHeight;
      }
      const active = document.activeElement;
      const isChatField =
        Boolean(active) &&
        (active?.tagName === 'TEXTAREA' || active?.tagName === 'INPUT') &&
        Boolean(active?.closest('[data-cherry-chat]'));
      const shrank = baseInnerHeightRef.current - window.innerHeight > 120;
      setLayoutShrankByKeyboard(isMessagesRoute && isChatField && shrank);
    };

    const onFocusOut = () => {
      window.setTimeout(updateKeyboardState, 80);
    };
    window.addEventListener('resize', updateKeyboardState);
    window.addEventListener('focusin', updateKeyboardState);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('resize', updateKeyboardState);
      window.removeEventListener('focusin', updateKeyboardState);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, [isMessagesRoute]);
  const displayName =
    role === 'provider'
      ? activeProvider?.displayName || userAccount?.displayName || 'Companion'
      : role === 'client'
      ? userAccount?.displayName || 'Member'
      : 'Trust & Safety Admin';
  const subtitle =
    role === 'client'
      ? userAccount?.neighborhood || 'Nairobi'
      : role === 'provider'
      ? activeProvider?.isOnline
        ? 'Online · Nairobi'
        : 'Offline'
      : 'Executive console';
  const cityLabel =
    (role === 'provider' ? activeProvider?.city : userAccount?.city) || 'Nairobi, Kenya';
  const cityName = cityLabel.replace(/,\s*Kenya$/i, '');
  const avatarSrc = role === 'provider'
    ? activeProvider ? getPrimaryPhoto(activeProvider) : userAccount?.avatarUrl
    : userAccount?.avatarUrl;

  return (
    <div data-cherry-app="" className="min-h-screen text-[#25131F] flex">
      {/* Desktop Sidebar ONLY (hidden on mobile & small tablet) - Luxury Noir Dark Theme */}
      <aside
        data-cherry-sidebar="dark"
        className="hidden lg:flex lg:flex-col lg:w-[264px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r text-white border-white/10"
      >
        <div className="px-4 h-[78px] flex items-center border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              if (role === 'client') navigateClient('home');
              else if (role === 'provider') navigateProvider('dashboard');
              else navigateAdmin('overview');
            }}
            className="focus:outline-none transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
          >
            <img src="/Cherry-Brand-Aligned.png" alt="Cherry — Good company. Better moments." className="ml-2 h-auto w-[168px] max-w-full object-contain" />
          </button>
        </div>

        {/* Primary sidebar navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto" aria-label="Sidebar navigation">
          {role === 'client' && (
            <>
              <SidebarSectionLabel>DISCOVER</SidebarSectionLabel>
              {clientNav.slice(0, 2).map((item) => (
                <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                  active={clientRoute === item.id || (item.id === 'explore' && clientRoute === 'provider-detail')}
                  badge={item.badge} onClick={() => navigateClient(item.id)} />
              ))}
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>YOUR ACTIVITY</SidebarSectionLabel>
                {clientNav.slice(2, 4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={clientRoute === item.id} badge={item.badge}
                    onClick={() => navigateClient(item.id)} />
                ))}
                <SidebarNavItem icon={Bell} label="Notifications" active={clientRoute === 'notifications'}
                  badge={unreadClientNotifications} onClick={() => navigateClient('notifications')} />
              </div>
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>ACCOUNT</SidebarSectionLabel>
                {clientNav.slice(4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={clientRoute === item.id} onClick={() => navigateClient(item.id)} />
                ))}
              </div>
            </>
          )}

          {role === 'provider' && (
            <>
              <SidebarSectionLabel>OVERVIEW</SidebarSectionLabel>
              {providerNav.slice(0, 1).map((item) => (
                <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                  active={providerRoute === item.id} onClick={() => navigateProvider(item.id)} />
              ))}
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>BOOKING TOOLS</SidebarSectionLabel>
                {providerNav.slice(1, 4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={providerRoute === item.id} badge={item.badge}
                    onClick={() => navigateProvider(item.id)} />
                ))}
              </div>
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>COMMUNICATION</SidebarSectionLabel>
                <SidebarNavItem icon={MessageCircle} label="Messages" active={providerRoute === 'messages'}
                  badge={unreadProviderMessages} onClick={() => navigateProvider('messages')} />
                <SidebarNavItem icon={Bell} label="Notifications" active={providerRoute === 'notifications'}
                  badge={unreadProviderNotifications} onClick={() => navigateProvider('notifications')} />
              </div>
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>ACCOUNT</SidebarSectionLabel>
                {providerNav.slice(4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={providerRoute === item.id} onClick={() => navigateProvider(item.id)} />
                ))}
              </div>
            </>
          )}

          {role === 'admin' && (
            <>
              <SidebarSectionLabel>OVERVIEW</SidebarSectionLabel>
              {adminNav.slice(0, 1).map((item) => (
                <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                  active={adminRoute === item.id} onClick={() => navigateAdmin(item.id)} />
              ))}
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>MEMBERS & BOOKINGS</SidebarSectionLabel>
                {adminNav.slice(1, 4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={adminRoute === item.id} badge={item.badge}
                    onClick={() => navigateAdmin(item.id)} />
                ))}
              </div>
              <div className="mt-3 border-t border-white/10">
                <SidebarSectionLabel>TRUST & ACCESS</SidebarSectionLabel>
                {adminNav.slice(4).map((item) => (
                  <SidebarNavItem key={item.id} icon={item.icon} label={item.label}
                    active={adminRoute === item.id} badge={item.badge}
                    onClick={() => navigateAdmin(item.id)} />
                ))}
              </div>
            </>
          )}
        </nav>

        {/* Bottom currency, safety & account section */}
        <div className="p-3 border-t border-white/10 space-y-2.5">
          <button
            type="button"
            onClick={toggleCurrency}
            className="w-full flex items-center justify-between gap-2 px-4 h-11 rounded-[13px] text-[13.5px] font-medium border border-white/15 bg-white/8 text-white hover:bg-white/14 transition-all duration-150 hover:-translate-y-0.5"
          >
            <span>Display currency</span>
            <span className="font-semibold tabular-nums text-[#E6A4B8]">
              {currency === 'KES' ? 'KES (KSh)' : 'USD ($)'}
            </span>
          </button>

          {isSystemAdmin && (
            <button
              type="button"
              onClick={() => setAdminMode(!isAdmin)}
              className={`w-full flex items-center gap-2.5 px-4 h-11 rounded-[13px] text-[13.5px] font-medium border transition-all duration-150 hover:-translate-y-0.5 ${
                isAdmin
                  ? 'bg-white text-[#25131F] border-white hover:bg-white/90'
                  : 'bg-[#C13F69] text-white border-[#C13F69] hover:bg-[#A93259]'
              }`}
            >
              <ShieldCheck className="w-4.5 h-4.5 shrink-0" />
              <span>{isAdmin ? 'Exit admin console' : 'Admin console'}</span>
            </button>
          )}

          <div className="flex items-center justify-between gap-2.5 px-2 pt-1.5">
            <div className="flex items-center gap-3 min-w-0">
              {role === 'provider' && activeProvider ? (
                <SafeImage
                  src={getPrimaryPhoto(activeProvider)}
                  alt={displayName}
                  fallbackName={displayName}
                  className="w-9 h-9 rounded-full shrink-0 ring-1 ring-white/20"
                />
              ) : role === 'client' && userAccount?.avatarUrl ? (
                <SafeImage
                  src={userAccount.avatarUrl}
                  alt={displayName}
                  fallbackName={displayName}
                  className="w-9 h-9 rounded-full shrink-0 ring-1 ring-white/20"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {isAdmin ? 'AD' : userAccount?.initials || 'CH'}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate text-white">
                  {displayName}
                </p>
                <p className="text-xs truncate text-white/65">
                  {subtitle}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 px-2 pt-1 text-[10px] font-medium text-white/50">
            <a href="/terms" className="hover:text-white/85 transition-colors">Terms &amp; Conditions</a>
            <a href="/guidelines" className="hover:text-white/85 transition-colors">Community Guidelines</a>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[264px] overflow-x-clip">
        {/* Upgraded Desktop & Mobile Contextual Top Navbar */}
        <header
          data-cherry-header=""
          className={`sticky top-0 z-30 h-16 lg:h-[72px] backdrop-blur-xl border-b px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4 transition-all duration-200 ${
            headerScrolled
              ? 'bg-white/95 border-[#E6DCE0] shadow-[0_6px_22px_rgba(37,19,31,0.06)]'
              : 'bg-white/85 border-[#EEE6E9]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => {
                if (role === 'client') navigateClient('home');
                else if (role === 'provider') navigateProvider('dashboard');
                else navigateAdmin('overview');
              }}
              className="lg:hidden shrink-0"
              aria-label="Go to home"
            >
              <img src="/Cherry-Brand-Dark-Aligned.png" alt="Cherry — Good company. Better moments." className="h-auto w-[min(31.6vw,132px)] object-contain" />
            </button>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-[13px] font-semibold leading-tight tracking-[-0.02em] text-[#351923] sm:text-sm">{pageTitle}</p>
              <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[10px] font-medium leading-tight text-[#8D8187] sm:text-[11px]">
                {role === 'client' ? <MapPin className="h-3 w-3 shrink-0 text-[#C13F69]" /> : role === 'provider' ? <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${activeProvider?.isOnline ? 'bg-emerald-500' : 'bg-[#A69BA0]'}`} /> : <ShieldCheck className="h-3 w-3 shrink-0 text-[#C13F69]" />}
                <span className="truncate">{subtitle}</span>
              </p>
            </div>
          </div>

          {/* Center Horizontal Quick Navigation (desktop xl+) */}
          <nav
            aria-label="Quick navigation"
            className="hidden xl:flex items-center gap-1 h-full"
          >
            {role === 'client' &&
              clientNav.slice(0, 4).map((item) => {
                const Icon = item.icon;
                const active =
                  clientRoute === item.id ||
                  (item.id === 'explore' && clientRoute === 'provider-detail');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateClient(item.id)}
                    className={`relative h-full px-3.5 inline-flex items-center gap-2 text-[13px] whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[#351923] font-semibold'
                        : 'text-[#6E5C67] font-medium hover:text-[#351923]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#C13F69]' : 'text-[#96838E]'}`} />
                    <span>{item.label}</span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="cherry-top-nav-underline"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-[#C13F69]"
                      />
                    )}
                  </button>
                );
              })}

            {role === 'provider' &&
              [
                { id: 'dashboard' as ProviderRoute, label: 'Dashboard', icon: LayoutDashboard, badge: 0 },
                { id: 'requests' as ProviderRoute, label: 'Requests', icon: Inbox, badge: pendingProviderRequestsCount },
                { id: 'bookings' as ProviderRoute, label: 'Bookings', icon: CalendarCheck, badge: 0 },
                { id: 'messages' as ProviderRoute, label: 'Messages', icon: MessageCircle, badge: unreadProviderMessages },
              ].map((item) => {
                const Icon = item.icon;
                const active = providerRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateProvider(item.id)}
                    className={`relative h-full px-3.5 inline-flex items-center gap-2 text-[13px] whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[#351923] font-semibold'
                        : 'text-[#6E5C67] font-medium hover:text-[#351923]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#C13F69]' : 'text-[#96838E]'}`} />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="cherry-top-nav-underline"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-[#C13F69]"
                      />
                    )}
                  </button>
                );
              })}

            {role === 'admin' &&
              [
                { id: 'overview' as AdminRoute, label: 'Overview', icon: LayoutDashboard, badge: 0 },
                { id: 'providers' as AdminRoute, label: 'Companions', icon: UserCheck, badge: pendingAdminVerificationsCount },
                { id: 'reports' as AdminRoute, label: 'Reports', icon: ShieldAlert, badge: openAdminReportsCount },
                { id: 'revenue' as AdminRoute, label: 'Escrow', icon: Coins, badge: 0 },
              ].map((item) => {
                const Icon = item.icon;
                const active = adminRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateAdmin(item.id)}
                    className={`relative h-full px-3.5 inline-flex items-center gap-2 text-[13px] whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[#351923] font-semibold'
                        : 'text-[#6E5C67] font-medium hover:text-[#351923]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#C13F69]' : 'text-[#96838E]'}`} />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#C13F69] text-white text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                    {active && (
                      <motion.span
                        layoutId="cherry-top-nav-underline"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-t-full bg-[#C13F69]"
                      />
                    )}
                  </button>
                );
              })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div
              title={cityLabel}
              aria-label={`Location: ${cityLabel}`}
              className="hidden sm:inline-flex h-8 sm:h-9 items-center gap-1.5 px-2.5 text-[11px] font-medium text-[#6B5362]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C13F69]" />
              <span className="truncate">{cityName}</span>
            </div>

            {isSystemAdmin && (
              <button
                type="button"
                onClick={() => setAdminMode(!isAdmin)}
                className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[#C13F69]/30 ${
                  isAdmin
                    ? 'bg-[#F7E9ED] text-[#9F3154]'
                    : 'text-[#5F4A52] hover:bg-[#F7E9ED] hover:text-[#9F3154]'
                }`}
                aria-label={isAdmin ? 'Exit admin dashboard' : 'Open admin dashboard'}
                title={isAdmin ? 'Exit admin dashboard' : 'Admin dashboard'}
              >
                <ShieldCheck className="h-5 w-5" />
              </button>
            )}

            {/* KES / USD toggle */}
            <button
              type="button"
              onClick={toggleCurrency}
              className="hidden lg:inline-flex h-9 px-3 rounded-xl border border-[#EEE6E9] bg-white hover:border-[#C13F69] text-xs font-semibold text-[#351923] items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              aria-label="Toggle currency between KES and USD"
            >
              <span className={currency === 'KES' ? 'text-[#C13F69]' : 'text-[#8D8187]'}>KES</span>
              <span className="text-[#E0D6DA]">/</span>
              <span className={currency === 'USD' ? 'text-[#C13F69]' : 'text-[#8D8187]'}>USD</span>
            </button>

            {role === 'provider' && (
              <button
                type="button"
                onClick={() => navigateProvider('messages')}
                className="lg:hidden relative min-w-[38px] min-h-[38px] flex items-center justify-center rounded-[13px] text-[#514958] hover:bg-[#F7E9ED] transition-colors"
                aria-label="Messages"
              >
                <MessageCircle className="w-5 h-5" />
                {unreadProviderMessages > 0 && (
                  <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadProviderMessages}
                  </span>
                )}
              </button>
            )}

            {!isAdmin && (
              <button
                type="button"
                onClick={() =>
                  role === 'client'
                    ? navigateClient('notifications')
                    : navigateProvider('notifications')
                }
                className="relative min-w-[38px] min-h-[38px] flex items-center justify-center rounded-[13px] text-[#514958] hover:bg-[#F7E9ED] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifs > 0 && (
                  <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {unreadNotifs}
                  </span>
                )}
              </button>
            )}

            {/* Interactive Desktop Account Dropdown */}
            <div ref={accountMenuRef} className="hidden lg:block relative pl-2.5 ml-0.5 border-l border-[#EEE6E9]">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                className="flex min-w-0 items-center gap-2.5 rounded-xl py-1 px-2 hover:bg-[#FAF6F8] transition-colors focus:outline-none focus:ring-2 focus:ring-[#C13F69]/25"
              >
                <SafeImage
                  src={avatarSrc}
                  alt={displayName}
                  fallbackName={displayName}
                  className="h-9 w-9 shrink-0 rounded-full ring-1 ring-[#EEE6E9]"
                />
                <div className="min-w-0 max-w-[138px] text-left">
                  <p className="truncate text-xs font-semibold text-[#351923]">{displayName}</p>
                  <p className="truncate text-[10px] text-[#8D8187]">
                    {role === 'provider' ? (activeProvider?.isOnline ? 'Available now' : 'Currently offline') : role === 'client' ? 'Cherry member' : 'Administrator'}
                  </p>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#8D8187] transition-transform duration-150 ${
                    accountMenuOpen ? 'rotate-180 text-[#C13F69]' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15, ease: 'easeOut' }}
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#EEE6E9] bg-white shadow-[0_14px_40px_rgba(37,19,31,0.12)] py-2 z-50 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-[#F3ECEF]">
                      <p className="text-sm font-semibold text-[#351923] truncate">{displayName}</p>
                      <p className="text-xs text-[#8D8187] truncate">{userAccount?.email || subtitle}</p>
                    </div>

                    <div className="py-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          if (role === 'client') navigateClient('profile');
                          else if (role === 'provider') navigateProvider('profile');
                          else navigateAdmin('overview');
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#351923] hover:bg-[#FAF6F8] flex items-center gap-2.5 transition-colors"
                      >
                        <User className="w-4 h-4 text-[#8D8187]" />
                        <span>{isAdmin ? 'Admin overview' : 'Account & profile'}</span>
                      </button>

                      {!isAdmin && (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              if (role === 'client') navigateClient('messages');
                              else navigateProvider('messages');
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-medium text-[#351923] hover:bg-[#FAF6F8] flex items-center justify-between transition-colors"
                          >
                            <span className="flex items-center gap-2.5">
                              <MessageCircle className="w-4 h-4 text-[#8D8187]" />
                              <span>Messages</span>
                            </span>
                            {(role === 'client' ? unreadClientMessages : unreadProviderMessages) > 0 && (
                              <span className="text-[11px] font-semibold text-[#C13F69] tabular-nums">
                                {role === 'client' ? unreadClientMessages : unreadProviderMessages}
                              </span>
                            )}
                          </button>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              if (role === 'client') navigateClient('notifications');
                              else navigateProvider('notifications');
                            }}
                            className="w-full px-4 py-2 text-left text-xs font-medium text-[#351923] hover:bg-[#FAF6F8] flex items-center justify-between transition-colors"
                          >
                            <span className="flex items-center gap-2.5">
                              <Bell className="w-4 h-4 text-[#8D8187]" />
                              <span>Notifications</span>
                            </span>
                            {unreadNotifs > 0 && (
                              <span className="text-[11px] font-semibold text-[#C13F69] tabular-nums">
                                {unreadNotifs}
                              </span>
                            )}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setEmergencyModalOpen(true);
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-medium text-[#351923] hover:bg-[#FAF6F8] flex items-center gap-2.5 transition-colors"
                      >
                        <Shield className="w-4 h-4 text-[#8D8187]" />
                        <span>Safety center</span>
                      </button>

                      {isSystemAdmin && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setAdminMode(!isAdmin);
                          }}
                          className="w-full px-4 py-2 text-left text-xs font-medium text-[#9F3154] hover:bg-[#FFF5F8] flex items-center gap-2.5 transition-colors"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{isAdmin ? 'Exit admin console' : 'Open admin console'}</span>
                        </button>
                      )}
                    </div>

                    <div className="border-t border-[#F3ECEF] pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          requestSignOut();
                        }}
                        className="w-full px-4 py-2 text-left text-xs font-semibold text-[#B4233C] hover:bg-[#FFF1F3] flex items-center gap-2.5 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => role === 'client' ? navigateClient('profile') : role === 'provider' ? navigateProvider('profile') : undefined}
              className="lg:hidden flex min-w-0 max-w-[132px] items-center gap-2 rounded-full py-1 pl-1 pr-2 text-left transition-colors hover:bg-[#F8F2F5]"
              aria-label="Open My Profile"
            >
              <SafeImage src={avatarSrc} alt={displayName} fallbackName={displayName} className="h-8 w-8 shrink-0 rounded-full ring-1 ring-[#EEE6E9]" />
              <span className="min-w-0 truncate text-[11px] font-semibold text-[#553744]">{displayName}</span>
            </button>
          </div>
        </header>

        {/* Scrollable main content with generous bottom padding on mobile for fixed nav */}
        <main
          onTouchStart={handlePageTouchStart}
          onTouchEnd={handlePageTouchEnd}
          onTouchCancel={() => { pageTouchStartRef.current = null; }}
          className={
            isMessagesRoute
              ? 'flex-1 w-full min-h-0 max-w-none mx-0 px-0 py-0 pb-0'
              : `flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-28 lg:pb-12 ${
                  (role === 'client' && clientRoute === 'home') ||
                  (role === 'provider' && providerRoute === 'dashboard')
                    ? 'client-home-main'
                    : ''
                } ${
                  role === 'provider' && providerRoute === 'dashboard'
                    ? 'provider-home-main'
                    : ''
                }`
          }
        >
          {isMessagesRoute ? (
            children
          ) : (
            <div
              key={`${role}:${clientRoute}:${providerRoute}:${adminRoute}`}
              className={swipeEnterDirection ? `cherry-swipe-enter-${swipeEnterDirection}` : 'cherry-view-enter'}
            >
              {children}
            </div>
          )}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar — Mobile & Tablet ONLY (< lg) */}
      <nav
        data-cherry-tab-bar=""
        aria-hidden={layoutShrankByKeyboard}
        className={`lg:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+10px)] left-3 right-3 z-40 flex justify-center transition-transform duration-200 ${
          layoutShrankByKeyboard ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
        aria-label="Mobile navigation"
      >
        <div className={`flex h-[64px] w-full max-w-[680px] items-center gap-0.5 rounded-[22px] border border-[#E9E0E4]/90 bg-white/88 px-1.5 shadow-[0_8px_28px_rgba(37,19,31,0.10)] backdrop-blur-2xl supports-[backdrop-filter]:bg-white/78 ${role === 'admin' ? 'overflow-x-auto no-scrollbar' : ''}`}>
          {role === 'client' &&
            clientNav.map((item) => {
              const Icon = item.icon;
              const active =
                clientRoute === item.id ||
                (item.id === 'explore' && clientRoute === 'provider-detail');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateClient(item.id)}
                  className={`relative flex min-w-0 flex-1 flex-col items-center justify-center h-[58px] rounded-[20px] transition-all duration-200 active:scale-[0.96] ${
                    active ? 'text-[#B33260]' : 'text-[#80757C] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.8} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-1 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}

          {role === 'provider' &&
            providerNav.map((item) => {
              const Icon = item.icon;
              const active = providerRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateProvider(item.id)}
                  className={`relative flex min-w-0 flex-1 flex-col items-center justify-center h-[58px] rounded-[20px] transition-all duration-200 active:scale-[0.96] ${
                    active ? 'text-[#B33260]' : 'text-[#80757C] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.8} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-1 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}

          {role === 'admin' &&
            adminNav.map((item) => {
              const Icon = item.icon;
              const active = adminRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateAdmin(item.id)}
                  className={`relative flex min-w-[50px] flex-1 flex-col items-center justify-center h-[58px] rounded-[20px] transition-all duration-200 active:scale-[0.96] ${
                    active ? 'text-[#B33260]' : 'text-[#80757C] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.8} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-1 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
        </div>
      </nav>
    </div>
  );
}
