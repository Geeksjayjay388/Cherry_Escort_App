import React from 'react';
import {
  ArrowLeftRight,
  Bell,
  CalendarCheck,
  Compass,
  DollarSign,
  Home,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Shield,
  ShieldAlert,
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
    state,
    activeClient,
    activeProvider,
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
    setRoleSwitcherOpen,
    logout,
  } = useCherry();

  const role = state.activeRole;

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
    { id: 'earnings', label: 'Earnings', icon: DollarSign },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const adminNav: Array<{ id: AdminRoute; label: string; icon: React.ElementType; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'providers', label: 'Providers', icon: UserCheck, badge: pendingAdminVerificationsCount },
    { id: 'users', label: 'Clients', icon: Users },
    { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
    { id: 'reports', label: 'Reports', icon: ShieldAlert, badge: openAdminReportsCount },
  ];

  const pageTitle = (() => {
    if (role === 'client') {
      const map: Record<ClientRoute, string> = {
        home: 'Home',
        explore: 'Discover',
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
        dashboard: 'Provider dashboard',
        requests: 'Incoming requests',
        bookings: 'Booking management',
        earnings: 'Earnings (simulated)',
        profile: 'Profile & gallery',
        messages: 'Messages',
        notifications: 'Notifications',
      };
      return map[providerRoute];
    }
    const map: Record<AdminRoute, string> = {
      overview: 'Platform overview',
      providers: 'Provider verification',
      users: 'Client directory',
      bookings: 'All bookings',
      reports: 'Reports & disputes',
    };
    return map[adminRoute];
  })();

  const unreadNotifs =
    role === 'client' ? unreadClientNotifications : role === 'provider' ? unreadProviderNotifications : 0;

  const isAdmin = role === 'admin';

  return (
    <div className="min-h-screen bg-[#FFF8FB] text-[#25131F] flex">
      {/* Desktop Sidebar ONLY (hidden on mobile & small tablet) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r ${
          isAdmin
            ? 'bg-[#25131F] text-white border-white/10'
            : 'bg-white text-[#25131F] border-[#EFE0E7]'
        }`}
      >
        <div className="px-6 h-16 flex items-center justify-between border-b border-current/8">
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
        </div>

        {/* Role indicator & instant switch trigger */}
        <div className="px-4 pt-4 pb-2">
          <button
            type="button"
            onClick={() => setRoleSwitcherOpen(true)}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left border transition-colors ${
              isAdmin
                ? 'bg-white/6 border-white/12 hover:bg-white/10 text-white'
                : 'bg-[#FFF8FB] border-[#EFE0E7] hover:border-[#FF8DB7] text-[#25131F]'
            }`}
          >
            <div className="min-w-0">
              <p className={`text-[11px] ${isAdmin ? 'text-[#FF8DB7]' : 'text-[#6B5362]'}`}>
                Active view
              </p>
              <p className="text-xs font-semibold truncate">
                {role === 'client'
                  ? 'Client marketplace'
                  : role === 'provider'
                  ? `Provider · ${activeProvider.displayName}`
                  : 'Admin console'}
              </p>
            </div>
            <ArrowLeftRight
              className={`w-4 h-4 shrink-0 ${isAdmin ? 'text-[#FF8DB7]' : 'text-[#F42E85]'}`}
            />
          </button>
        </div>

        {/* Primary sidebar navigation */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto" aria-label="Sidebar navigation">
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
                    className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#FCE7EF] text-[#D91F55]'
                        : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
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
                  <Bell className={`w-4.5 h-4.5 ${clientRoute === 'notifications' ? 'text-[#F42E85]' : ''}`} />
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
                    className={`w-full flex items-center justify-between gap-3 px-3.5 h-11 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#FCE7EF] text-[#D91F55]'
                        : 'text-[#6B5362] hover:bg-[#FFF8FB] hover:text-[#25131F]'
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
                    <MessageCircle className={`w-4.5 h-4.5 ${providerRoute === 'messages' ? 'text-[#F42E85]' : ''}`} />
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
                    <Bell className={`w-4.5 h-4.5 ${providerRoute === 'notifications' ? 'text-[#F42E85]' : ''}`} />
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

        {/* Bottom safety + account section */}
        <div
          className={`p-3 border-t space-y-2 ${
            isAdmin ? 'border-white/10' : 'border-[#EFE0E7]'
          }`}
        >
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

          <div className="flex items-center justify-between gap-2 px-2 py-1.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {role === 'provider' ? (
                <SafeImage
                  src={getPrimaryPhoto(activeProvider)}
                  alt={activeProvider.displayName}
                  fallbackName={activeProvider.displayName}
                  className="w-8 h-8 rounded-full shrink-0"
                />
              ) : role === 'client' ? (
                activeClient.avatarUrl ? (
                  <SafeImage
                    src={activeClient.avatarUrl}
                    alt={activeClient.displayName}
                    fallbackName={activeClient.displayName}
                    className="w-8 h-8 rounded-full shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#25131F] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                    {activeClient.initials}
                  </div>
                )
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#F42E85] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  AD
                </div>
              )}
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${isAdmin ? 'text-white' : 'text-[#25131F]'}`}>
                  {role === 'client'
                    ? activeClient.displayName
                    : role === 'provider'
                    ? activeProvider.displayName
                    : 'Trust & Safety Admin'}
                </p>
                <p className={`text-[11px] truncate ${isAdmin ? 'text-white/60' : 'text-[#6B5362]'}`}>
                  {role === 'client'
                    ? activeClient.neighborhood
                    : role === 'provider'
                    ? activeProvider.isOnline
                      ? 'Online'
                      : 'Offline'
                    : 'Executive console'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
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
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Compact Top Bar (<=52px mobile, 64px desktop) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-white/92 backdrop-blur-md border-b border-[#EFE0E7] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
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
              onClick={() => setRoleSwitcherOpen(true)}
              className="h-9 lg:h-10 px-3 lg:px-4 rounded-xl border border-[#EFE0E7] bg-[#FFF8FB] hover:border-[#F42E85] text-xs font-semibold text-[#25131F] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#F42E85]" />
              <span>
                {role === 'client' ? 'Client' : role === 'provider' ? 'Provider' : 'Admin'}
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable main content with generous bottom padding on mobile for fixed nav */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8 pb-24 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Fixed Bottom Navigation Bar — Mobile & Tablet ONLY (< lg) */}
      <nav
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
