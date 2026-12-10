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
  MessageCircle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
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
    { id: 'reports', label: 'Reports', icon: ShieldAlert, badge: openAdminReportsCount },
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
      reports: 'Reports & disputes',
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
  const [layoutShrankByKeyboard, setLayoutShrankByKeyboard] = useState(false);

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

  return (
    <div data-cherry-app="" className="min-h-screen bg-[#FFF8FB] text-[#25131F] flex">
      {/* Desktop Sidebar ONLY (hidden on mobile & small tablet) */}
      <aside
        data-cherry-sidebar={isAdmin ? 'dark' : 'light'}
        className={`hidden lg:flex lg:flex-col lg:w-[272px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r shadow-[8px_0_30px_rgba(53,25,35,0.045)] ${
          isAdmin
            ? 'text-white border-white/10'
            : 'text-[#25131F] border-[#EBDCE2]'
        }`}
      >
        <div
          className={`px-6 h-[78px] flex items-center justify-between border-b ${
            isAdmin ? 'border-white/10' : 'border-[#EBDCE2]/90'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (role === 'client') navigateClient('home');
              else if (role === 'provider') navigateProvider('dashboard');
              else navigateAdmin('overview');
            }}
            className="focus:outline-none transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
          >
            <CherryLogo size="md" variant={isAdmin ? 'light' : 'dark'} />
          </button>
          <span
            className={`text-xs font-semibold tracking-wide ${
              isAdmin ? 'text-[#E6A4B8]' : 'text-[#8F294E]'
            }`}
          >
            Kenya
          </span>
        </div>

        {/* Primary sidebar navigation */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto" aria-label="Sidebar navigation">
          {role === 'client' && (
            <>
              {clientNav.map((item) => {
                const Icon = item.icon;
                const active =
                  clientRoute === item.id ||
                  (item.id === 'explore' && clientRoute === 'provider-detail');
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-cherry-nav-item=""
                    onClick={() => navigateClient(item.id)}
                    className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#8F294E] font-semibold shadow-[0_4px_14px_rgba(143,41,78,0.1)] ring-1 ring-[#EAD6DF]'
                        : 'text-[#5C4953] font-medium hover:bg-white/80 hover:text-[#351923] hover:shadow-[0_2px_10px_rgba(53,25,35,0.05)]'
                    }`}
                  >
                    <span className="flex items-center gap-3.5 min-w-0">
                      <Icon
                        data-cherry-nav-icon=""
                        className={`w-5 h-5 shrink-0 ${
                          active ? 'text-[#C13F69]' : 'text-[#7D6671] group-hover:text-[#9F3154]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="min-w-[22px] h-5.5 px-1.5 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center tabular-nums shadow-2xs">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                data-cherry-nav-item=""
                onClick={() => navigateClient('notifications')}
                className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                  clientRoute === 'notifications'
                    ? 'bg-white text-[#8F294E] font-semibold shadow-[0_4px_14px_rgba(143,41,78,0.1)] ring-1 ring-[#EAD6DF]'
                    : 'text-[#5C4953] font-medium hover:bg-white/80 hover:text-[#351923] hover:shadow-[0_2px_10px_rgba(53,25,35,0.05)]'
                }`}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <Bell
                    data-cherry-nav-icon=""
                    className={`w-5 h-5 shrink-0 ${
                      clientRoute === 'notifications'
                        ? 'text-[#C13F69]'
                        : 'text-[#7D6671] group-hover:text-[#9F3154]'
                    }`}
                  />
                  <span className="truncate">Notifications</span>
                </span>
                {unreadClientNotifications > 0 && (
                  <span className="min-w-[22px] h-5.5 px-1.5 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center tabular-nums shadow-2xs">
                    {unreadClientNotifications}
                  </span>
                )}
              </button>
            </>
          )}

          {role === 'provider' && (
            <>
              {providerNav.map((item) => {
                const Icon = item.icon;
                const active = providerRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-cherry-nav-item=""
                    onClick={() => navigateProvider(item.id)}
                    className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#8F294E] font-semibold shadow-[0_4px_14px_rgba(143,41,78,0.1)] ring-1 ring-[#EAD6DF]'
                        : 'text-[#5C4953] font-medium hover:bg-white/80 hover:text-[#351923] hover:shadow-[0_2px_10px_rgba(53,25,35,0.05)]'
                    }`}
                  >
                    <span className="flex items-center gap-3.5 min-w-0">
                      <Icon
                        data-cherry-nav-icon=""
                        className={`w-5 h-5 shrink-0 ${
                          active ? 'text-[#C13F69]' : 'text-[#7D6671] group-hover:text-[#9F3154]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="min-w-[22px] h-5.5 px-1.5 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center tabular-nums shadow-2xs">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <div className="pt-3 mt-3 border-t border-[#EBDCE2]/90 space-y-1.5">
                <button
                  type="button"
                  data-cherry-nav-item=""
                  onClick={() => navigateProvider('messages')}
                  className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                    providerRoute === 'messages'
                      ? 'bg-white text-[#8F294E] font-semibold shadow-[0_4px_14px_rgba(143,41,78,0.1)] ring-1 ring-[#EAD6DF]'
                      : 'text-[#5C4953] font-medium hover:bg-white/80 hover:text-[#351923] hover:shadow-[0_2px_10px_rgba(53,25,35,0.05)]'
                  }`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    <MessageCircle
                      data-cherry-nav-icon=""
                      className={`w-5 h-5 shrink-0 ${
                        providerRoute === 'messages'
                          ? 'text-[#C13F69]'
                          : 'text-[#7D6671] group-hover:text-[#9F3154]'
                      }`}
                    />
                    <span className="truncate">Messages</span>
                  </span>
                  {unreadProviderMessages > 0 && (
                    <span className="min-w-[22px] h-5.5 px-1.5 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center tabular-nums shadow-2xs">
                      {unreadProviderMessages}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  data-cherry-nav-item=""
                  onClick={() => navigateProvider('notifications')}
                  className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                    providerRoute === 'notifications'
                      ? 'bg-white text-[#8F294E] font-semibold shadow-[0_4px_14px_rgba(143,41,78,0.1)] ring-1 ring-[#EAD6DF]'
                      : 'text-[#5C4953] font-medium hover:bg-white/80 hover:text-[#351923] hover:shadow-[0_2px_10px_rgba(53,25,35,0.05)]'
                  }`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    <Bell
                      data-cherry-nav-icon=""
                      className={`w-5 h-5 shrink-0 ${
                        providerRoute === 'notifications'
                          ? 'text-[#C13F69]'
                          : 'text-[#7D6671] group-hover:text-[#9F3154]'
                      }`}
                    />
                    <span className="truncate">Notifications</span>
                  </span>
                  {unreadProviderNotifications > 0 && (
                    <span className="min-w-[22px] h-5.5 px-1.5 rounded-full bg-red-600 text-white text-xs font-semibold flex items-center justify-center tabular-nums shadow-2xs">
                      {unreadProviderNotifications}
                    </span>
                  )}
                </button>
              </div>
            </>
          )}

          {role === 'admin' &&
            adminNav.map((item) => {
              const Icon = item.icon;
              const active = adminRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-cherry-nav-item=""
                  onClick={() => navigateAdmin(item.id)}
                  className={`group w-full flex items-center justify-between gap-3 px-4 h-12 rounded-[14px] text-[15px] leading-5 whitespace-nowrap ${
                    active
                      ? 'bg-[#C13F69] text-white font-semibold shadow-[0_4px_14px_rgba(193,63,105,0.3)]'
                      : 'text-white/80 font-medium hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    <Icon data-cherry-nav-icon="" className="w-5 h-5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`min-w-[22px] h-5.5 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center tabular-nums ${
                        active ? 'bg-white text-red-600' : 'bg-red-600 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        {/* Bottom currency, safety & account section */}
        <div
          className={`p-4 border-t space-y-2.5 ${
            isAdmin ? 'border-white/10' : 'border-[#EBDCE2]/90'
          }`}
        >
          <button
            type="button"
            onClick={toggleCurrency}
            className={`w-full flex items-center justify-between gap-2 px-4 h-11 rounded-[13px] text-[13.5px] font-medium border transition-all duration-150 hover:-translate-y-0.5 ${
              isAdmin
                ? 'bg-white/8 border-white/15 text-white hover:bg-white/14'
                : 'bg-white/85 border-[#EBDCE2] text-[#351923] hover:border-[#C13F69] hover:bg-white hover:shadow-xs'
            }`}
          >
            <span>Display currency</span>
            <span className={`font-semibold tabular-nums ${isAdmin ? 'text-[#E6A4B8]' : 'text-[#9F3154]'}`}>
              {currency === 'KES' ? 'KES (KSh)' : 'USD ($)'}
            </span>
          </button>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => setEmergencyModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-4 h-11 rounded-[13px] text-[13.5px] font-medium text-[#9F3154] bg-white/85 hover:bg-white border border-[#EBDCE2] hover:border-[#C13F69] hover:shadow-xs transition-all duration-150 hover:-translate-y-0.5"
            >
              <Shield className="w-4.5 h-4.5 shrink-0" />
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
                  : 'bg-[#351923] text-white border-[#351923] hover:bg-[#492331]'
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
                  className="w-9 h-9 rounded-full shrink-0 ring-1 ring-[#EBDCE2]"
                />
              ) : role === 'client' && userAccount?.avatarUrl ? (
                <SafeImage
                  src={userAccount.avatarUrl}
                  alt={displayName}
                  fallbackName={displayName}
                  className="w-9 h-9 rounded-full shrink-0 ring-1 ring-[#EBDCE2]"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#351923] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {isAdmin ? 'AD' : userAccount?.initials || 'CH'}
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-sm font-semibold truncate ${isAdmin ? 'text-white' : 'text-[#351923]'}`}>
                  {displayName}
                </p>
                <p className={`text-xs truncate ${isAdmin ? 'text-white/65' : 'text-[#776A70]'}`}>
                  {subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className={`p-2 rounded-xl transition-all duration-150 hover:scale-105 ${
                isAdmin
                  ? 'text-white/70 hover:text-white hover:bg-white/10'
                  : 'text-[#776A70] hover:text-[#9F3154] hover:bg-white'
              }`}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
        {/* Compact Top Bar (<=52px mobile, 64px desktop) */}
        <header data-cherry-header="" className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/92 backdrop-blur-md border-b border-[#EFE0E7] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Logo on mobile, contextual heading on desktop */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (role === 'client') navigateClient('home');
                else if (role === 'provider') navigateProvider('dashboard');
                else navigateAdmin('overview');
              }}
              className="lg:hidden shrink-0"
            >
              <CherryLogo size="sm" variant="dark" />
            </button>
            <span className="hidden lg:inline text-sm font-semibold text-[#25131F] truncate">
              {pageTitle}
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* KES / USD toggle */}
            <button
              type="button"
              onClick={toggleCurrency}
              className="hidden lg:inline-flex h-9 px-3 rounded-xl border border-[#EFE0E7] bg-[#FFF8FB] hover:border-[#F42E85] text-xs font-semibold text-[#25131F] items-center gap-1 transition-colors whitespace-nowrap shrink-0"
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
                className="lg:hidden relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#25131F] hover:bg-[#FCE7EF]/60 transition-colors"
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
                className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#D91F55] hover:bg-[#FCE7EF]/60 transition-colors"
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
                className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#25131F] hover:bg-[#FCE7EF]/60 transition-colors"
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

            <button
              type="button"
              onClick={() => void logout()}
              className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#6B5362] hover:bg-[#FCE7EF]/60 hover:text-[#D91F55] transition-colors"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Scrollable main content with generous bottom padding on mobile for fixed nav */}
        <main
          className={
            isMessagesRoute
              ? 'flex-1 w-full min-h-0 max-w-none mx-0 px-0 py-0 pb-0'
              : `flex-1 w-full max-w-[1480px] mx-auto px-3.5 sm:px-6 lg:px-6 py-4 sm:py-5 lg:py-7 pb-24 lg:pb-12 ${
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
              className="cherry-view-enter"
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
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFE0E7] pb-safe transition-transform duration-150 ${
          layoutShrankByKeyboard ? 'translate-y-full pointer-events-none' : 'translate-y-0'
        }`}
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 items-center max-w-xl mx-auto">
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
                  className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                    active ? 'text-[#F42E85]' : 'text-[#7D6976] hover:text-[#25131F]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] mt-1 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
                  className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                    active ? 'text-[#F42E85]' : 'text-[#7D6976] hover:text-[#25131F]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] mt-1 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
                  className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                    active ? 'text-[#F42E85]' : 'text-[#7D6976] hover:text-[#25131F]'
                  }`}
                >
                  <span className="relative">
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.3 : 1.85} />
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className={`text-[10px] mt-1 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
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
