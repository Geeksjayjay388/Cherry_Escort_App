import React from 'react';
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
        className={`hidden lg:flex lg:flex-col lg:w-[264px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r shadow-[8px_0_30px_rgba(53,25,35,0.035)] ${
          isAdmin
            ? 'bg-[#25131F] text-white border-white/10'
            : 'bg-white text-[#25131F] border-[#EFE0E7]'
        }`}
      >
        <div className="px-5 h-[76px] flex items-center justify-between border-b border-current/8">
          <button
            type="button"
            onClick={() => {
              if (role === 'client') navigateClient('home');
              else if (role === 'provider') navigateProvider('dashboard');
              else navigateAdmin('overview');
            }}
            className="focus:outline-none"
          >
            <CherryLogo size="md" variant={isAdmin ? 'light' : 'dark'} />
          </button>
          <span
            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
              isAdmin ? 'bg-white/10 text-[#FF8DB7]' : 'bg-[#FCE7EF]/80 text-[#D91F55]'
            }`}
          >
            Nairobi
          </span>
        </div>

        {/* Primary sidebar navigation */}
        <nav className="flex-1 px-3.5 py-6 space-y-1.5 overflow-y-auto" aria-label="Sidebar navigation">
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
                    onClick={() => navigateClient(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-[13px] text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-[#F7E9ED] text-[#8F294E] shadow-[inset_3px_0_0_#C13F69]'
                        : 'text-[#776A70] hover:bg-[#FAF6F7] hover:text-[#351923]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-[#F42E85]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => navigateClient('notifications')}
                className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                  clientRoute === 'notifications'
                    ? 'bg-[#FCE7EF] text-[#D91F55]'
                    : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Bell
                    className={`w-4.5 h-4.5 ${clientRoute === 'notifications' ? 'text-[#F42E85]' : ''}`}
                  />
                  <span>Notifications</span>
                </span>
                {unreadClientNotifications > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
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
                    onClick={() => navigateProvider(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-[13px] text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-[#F7E9ED] text-[#8F294E] shadow-[inset_3px_0_0_#C13F69]'
                        : 'text-[#776A70] hover:bg-[#FAF6F7] hover:text-[#351923]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? 'text-[#F42E85]' : ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              <div className="pt-2 mt-2 border-t border-[#EFE0E7] space-y-1">
                <button
                  type="button"
                  onClick={() => navigateProvider('messages')}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                    providerRoute === 'messages'
                      ? 'bg-[#FCE7EF] text-[#D91F55]'
                      : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <MessageCircle
                      className={`w-4.5 h-4.5 ${providerRoute === 'messages' ? 'text-[#F42E85]' : ''}`}
                    />
                    <span>Messages</span>
                  </span>
                  {unreadProviderMessages > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                      {unreadProviderMessages}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigateProvider('notifications')}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                    providerRoute === 'notifications'
                      ? 'bg-[#FCE7EF] text-[#D91F55]'
                      : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Bell
                      className={`w-4.5 h-4.5 ${providerRoute === 'notifications' ? 'text-[#F42E85]' : ''}`}
                    />
                    <span>Notifications</span>
                  </span>
                  {unreadProviderNotifications > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#F42E85] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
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
                  onClick={() => navigateAdmin(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#F42E85] text-white'
                      : 'text-white/75 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center tabular-nums ${
                        active ? 'bg-white text-[#D91F55]' : 'bg-[#F42E85] text-white'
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
          className={`p-3 border-t space-y-2 ${
            isAdmin ? 'border-white/10' : 'border-[#EFE0E7]'
          }`}
        >
          <button
            type="button"
            onClick={toggleCurrency}
            className={`w-full flex items-center justify-between gap-2 px-3.5 h-10 rounded-xl text-xs font-medium border transition-colors ${
              isAdmin
                ? 'bg-white/6 border-white/12 text-white hover:bg-white/10'
                : 'bg-[#FFF8FB] border-[#EFE0E7] text-[#25131F] hover:border-[#F42E85]'
            }`}
          >
            <span>Display currency</span>
            <span className="font-semibold text-[#F42E85]">
              {currency === 'KES' ? 'KES (KSh)' : 'USD ($)'}
            </span>
          </button>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => setEmergencyModalOpen(true)}
              className="w-full flex items-center gap-2.5 px-3.5 h-10 rounded-xl text-xs font-medium text-[#D91F55] bg-[#FFF8FB] hover:bg-[#FCE7EF] border border-[#EFE0E7] transition-colors"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>Safety assistance</span>
            </button>
          )}

          {isSystemAdmin && (
            <button
              type="button"
              onClick={() => setAdminMode(!isAdmin)}
              className={`w-full flex items-center gap-2.5 px-3.5 h-10 rounded-xl text-xs font-medium border transition-colors ${
                isAdmin
                  ? 'bg-white text-[#25131F] border-white hover:bg-white/90'
                  : 'bg-[#25131F] text-white border-[#25131F] hover:bg-[#3a1f31]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isAdmin ? 'Exit admin console' : 'Admin console'}</span>
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {role === 'provider' && activeProvider ? (
                <SafeImage
                  src={getPrimaryPhoto(activeProvider)}
                  alt={displayName}
                  fallbackName={displayName}
                  className="w-8 h-8 rounded-full shrink-0"
                />
              ) : role === 'client' && userAccount?.avatarUrl ? (
                <SafeImage
                  src={userAccount.avatarUrl}
                  alt={displayName}
                  fallbackName={displayName}
                  className="w-8 h-8 rounded-full shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {isAdmin ? 'AD' : userAccount?.initials || 'CH'}
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${isAdmin ? 'text-white' : 'text-[#25131F]'}`}>
                  {displayName}
                </p>
                <p className={`text-[11px] truncate ${isAdmin ? 'text-white/60' : 'text-[#6B5362]'}`}>
                  {subtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className={`p-2 rounded-lg transition-colors ${
                isAdmin
                  ? 'text-white/65 hover:text-white hover:bg-white/10'
                  : 'text-[#6B5362] hover:text-[#25131F] hover:bg-[#FFF8FB]'
              }`}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 lg:pl-[264px]">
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
                  <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#F42E85] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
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
                  <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#F42E85] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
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
              : `flex-1 w-full max-w-[1480px] mx-auto px-3.5 sm:px-6 lg:px-6 py-4 sm:py-5 lg:py-7 pb-24 lg:pb-12 ${role === 'client' && clientRoute === 'home' ? 'client-home-main' : ''}`
          }
        >
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar — Mobile & Tablet ONLY (< lg) */}
      <nav
        data-cherry-tab-bar=""
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFE0E7] pb-safe"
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
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F42E85] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F42E85] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
                      <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F42E85] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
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
