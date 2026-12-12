import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarCheck,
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
import { CherryLogo } from '../components/CherryLogo';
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
    logout,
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
    <div data-cherry-app="" className="min-h-screen bg-[#FFF8FB] text-[#25131F] flex">
      {/* Desktop Sidebar ONLY (hidden on mobile & small tablet) - Luxury Noir Dark Theme */}
      <aside
        data-cherry-sidebar="dark"
        className="hidden lg:flex lg:flex-col lg:w-[272px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r shadow-[8px_0_30px_rgba(20,8,16,0.35)] text-white border-white/10"
      >
        <div className="px-4 h-[78px] flex items-center justify-between border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              if (role === 'client') navigateClient('home');
              else if (role === 'provider') navigateProvider('dashboard');
              else navigateAdmin('overview');
            }}
            className="focus:outline-none transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
          >
            <CherryLogo size="md" variant="light" showTagline />
          </button>
          <span className="text-xs font-semibold tracking-wide text-[#E6A4B8]">
            Kenya
          </span>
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

          {!isAdmin && (
            <button
              type="button"
              onClick={() => setEmergencyModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-4 h-11 rounded-[13px] text-[13.5px] font-medium text-[#FFB3CA] bg-white/8 hover:bg-white/14 border border-white/15 hover:border-[#F42E85] transition-all duration-150 hover:-translate-y-0.5"
            >
              <Shield className="w-4.5 h-4.5 shrink-0 text-[#F42E85]" />
              <span>Safety assistance</span>
            </button>
          )}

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
            <button
              type="button"
              onClick={() => void logout()}
              className="p-2 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-all duration-150 hover:scale-105"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
          <div className="flex items-center gap-4 px-2 pt-1 text-[10px] font-medium text-white/50">
            <a href="/terms" className="hover:text-white/85 transition-colors">Terms &amp; Conditions</a>
            <a href="/guidelines" className="hover:text-white/85 transition-colors">Community Guidelines</a>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
        {/* iOS-style contextual top bar */}
        <header data-cherry-header="" className="sticky top-0 z-30 h-16 lg:h-[72px] bg-white/88 backdrop-blur-xl border-b border-[#EEE6E9] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4 shadow-[0_2px_14px_rgba(53,25,35,0.035)]">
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
              <CherryLogo size="sm" variant="dark" showTagline />
            </button>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-[13px] font-semibold leading-tight tracking-[-0.02em] text-[#351923] sm:text-sm">{pageTitle}</p>
              <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[10px] font-medium leading-tight text-[#8D8187] sm:text-[11px]">
                {role === 'client' ? <MapPin className="h-3 w-3 shrink-0 text-[#C13F69]" /> : role === 'provider' ? <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${activeProvider?.isOnline ? 'bg-emerald-500' : 'bg-[#A69BA0]'}`} /> : <ShieldCheck className="h-3 w-3 shrink-0 text-[#C13F69]" />}
                <span className="truncate">{subtitle}</span>
              </p>
            </div>
          </div>

          <div className="hidden xl:flex flex-1 items-center justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F0DEE5] bg-[#FFF8FA]/85 px-3.5 py-2 shadow-[0_4px_14px_rgba(53,25,35,0.045)]">
              <CherryLogo size="sm" variant="dark" iconOnly />
              <span className="text-[11px] font-semibold tracking-wide text-[#8F294E]">Good company. Better moments.</span>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div
              title={cityLabel}
              aria-label={`Location: ${cityLabel}`}
              className="inline-flex h-8 max-w-[82px] sm:h-9 sm:max-w-none items-center gap-1 sm:gap-1.5 rounded-full border border-[#F0DEE5] bg-gradient-to-b from-white to-[#FFF5F8] px-2 sm:px-3 text-[10px] sm:text-[11px] font-semibold text-[#71364C] shadow-[0_3px_10px_rgba(53,25,35,0.045)]"
            >
              <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#C13F69]" />
              <span className="truncate">{cityName}</span>
              <span className="hidden sm:inline shrink-0 text-[#A98B98]">· Kenya</span>
            </div>

            {isSystemAdmin && (
              <button
                type="button"
                onClick={() => setAdminMode(true)}
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-[13px] text-[19px] transition-colors hover:bg-[#FFF4D6] focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                aria-label="Open admin dashboard"
                title="Admin dashboard"
              >
                👑
              </button>
            )}

            {/* KES / USD toggle */}
            <button
              type="button"
              onClick={toggleCurrency}
              className="hidden lg:inline-flex h-9 px-3 rounded-[13px] border border-[#EEE6E9] bg-white/75 hover:border-[#C13F69] text-xs font-semibold text-[#351923] items-center gap-1 transition-colors whitespace-nowrap shrink-0 shadow-[0_2px_8px_rgba(53,25,35,0.035)]"
              aria-label="Toggle currency between KES and USD"
            >
              <span className={currency === 'KES' ? 'text-[#F42E85]' : 'text-[#6B5362]'}>KES</span>
              <span className="text-[#EFE0E7]">/</span>
              <span className={currency === 'USD' ? 'text-[#F42E85]' : 'text-[#6B5362]'}>USD</span>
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
                onClick={() => setEmergencyModalOpen(true)}
                className="lg:hidden min-w-[38px] min-h-[38px] flex items-center justify-center rounded-[13px] text-[#C13F69] hover:bg-[#F7E9ED] transition-colors"
                aria-label="Safety assistance"
              >
                <Shield className="w-5 h-5" />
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

            <div className="hidden lg:flex min-w-0 items-center gap-2.5 border-l border-[#EEE6E9] pl-3.5">
              <SafeImage
                src={avatarSrc}
                alt={displayName}
                fallbackName={displayName}
                className="h-9 w-9 shrink-0 rounded-full ring-1 ring-[#EEE6E9]"
              />
              <div className="min-w-0 max-w-[150px]">
                <p className="truncate text-xs font-semibold text-[#351923]">{displayName}</p>
                <p className="truncate text-[10px] text-[#8D8187]">
                  {role === 'provider' ? activeProvider?.isOnline ? 'Available now' : 'Currently offline' : role === 'client' ? 'Cherry member' : 'Administrator'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void logout()}
              className="lg:hidden min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[13px] text-[#8D8187] hover:bg-[#F7E9ED] hover:text-[#9F3154] transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-[18px] h-[18px]" />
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
              : `flex-1 w-full max-w-[1480px] mx-auto px-3.5 sm:px-6 lg:px-6 py-4 sm:py-5 lg:py-7 pb-28 lg:pb-12 ${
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
        <div className={`flex h-[60px] w-full max-w-[720px] items-center gap-1 rounded-[24px] border border-white/90 bg-white/90 px-2 shadow-[0_10px_30px_rgba(53,25,35,0.15),0_2px_8px_rgba(53,25,35,0.05)] backdrop-blur-2xl ${role === 'admin' ? 'overflow-x-auto no-scrollbar' : ''}`}>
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
                  className={`relative flex min-w-0 flex-1 flex-col items-center justify-center h-[54px] rounded-[18px] transition-all duration-200 ${
                    active ? 'bg-[#FCE7EF] text-[#C13F69]' : 'text-[#727080] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.35 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-0.5 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
                  className={`relative flex min-w-0 flex-1 flex-col items-center justify-center h-[54px] rounded-[18px] transition-all duration-200 ${
                    active ? 'bg-[#FCE7EF] text-[#C13F69]' : 'text-[#727080] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.35 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-0.5 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
                  className={`relative flex min-w-[50px] flex-1 flex-col items-center justify-center h-[54px] rounded-[18px] transition-all duration-200 ${
                    active ? 'bg-[#FCE7EF] text-[#C13F69]' : 'text-[#727080] hover:bg-[#F8F5F7] hover:text-[#351923]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.35 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`mt-0.5 max-w-full truncate px-0.5 text-[9px] leading-3 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
