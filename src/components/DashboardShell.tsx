import React, { Component, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  Boxes,
  CreditCard,
  Fuel,
  LayoutDashboard,
  LogOut,
  MailWarning,
  MapPin,
  Menu,
  PackageSearch,
  RefreshCw,
  Route,
  Settings,
  ShieldAlert,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { UserRole } from '../types/fleet';
import { getDefaultTabForRole, isTabPermittedForRole } from '../utils/authHelpers';
import { AiAssistantModule } from './AiAssistantModule';
import { AnalyticsModule } from './AnalyticsModule';
import { CargoProviderPanel } from './CargoProviderPanel';
import { DriverPanel } from './DriverPanel';
import { DriversModule } from './DriversModule';
import { ExpensesFuelModule } from './ExpensesFuelModule';
import { FleetModule } from './FleetModule';
import { MarketplaceModule } from './MarketplaceModule';
import { NotificationsSettingsModule } from './NotificationsSettingsModule';
import { OverviewModule } from './OverviewModule';
import { SubscriptionsModule } from './SubscriptionsModule';
import { TripsGpsModule } from './TripsGpsModule';

class DashboardErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-xs text-red-200">
          <p className="font-semibold text-white">Module encountered an unexpected error</p>
          <p className="mt-1">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 rounded-lg bg-orange-500 px-3 py-1.5 font-semibold text-white"
          >
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  onGoHome: () => void;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({ onGoHome }) => {
  const {
    profile,
    firebaseUser,
    emailVerified,
    isDemoMode,
    notifications,
    toasts,
    dismissToast,
    resendVerification,
    refreshEmailVerification,
    logout,
    switchDemoRole,
  } = useFleet();

  const [checkingVerification, setCheckingVerification] = useState(false);

  const role: UserRole =
    profile?.role && profile.role !== 'super_admin' ? profile.role : 'transporter';

  const navItems: NavItem[] = useMemo(() => {
    if (role === 'driver') {
      return [
        { id: 'driver_home', label: 'My Assigned Trips', icon: Truck },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];
    }

    if (role === 'cargo_provider') {
      return [
        { id: 'cargo_home', label: 'Cargo Workspace', icon: Boxes },
        { id: 'marketplace', label: 'Load Marketplace', icon: PackageSearch },
        { id: 'gps', label: 'Live Shipments', icon: MapPin },
        { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];
    }

    const base: NavItem[] = [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'fleet', label: 'My Fleet', icon: Truck },
      { id: 'drivers', label: 'Drivers', icon: Users },
      { id: 'trips', label: 'Trips', icon: Route },
      { id: 'gps', label: 'Live GPS Tracking', icon: MapPin },
      { id: 'marketplace', label: 'Load Marketplace', icon: PackageSearch },
      { id: 'expenses', label: 'Expense Manager', icon: Wallet },
      { id: 'fuel', label: 'Fuel Intelligence', icon: Fuel },
      { id: 'ai', label: 'AI Assistant', icon: Bot },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];

    return base;
  }, [role]);

  const [activeTab, setActiveTab] = useState<string>(navItems[0]?.id || 'overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!navItems.some((item) => item.id === activeTab)) {
      setActiveTab(navItems[0]?.id || 'overview');
    }
  }, [navItems, activeTab]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeNav = navItems.find((i) => i.id === activeTab) || navItems[0];

  const renderActiveContent = () => {
    const permittedTab = isTabPermittedForRole(role, activeTab)
      ? activeTab
      : getDefaultTabForRole(role);

    switch (permittedTab) {
      case 'overview':
        return <OverviewModule onNavigate={(tab) => setActiveTab(tab)} />;
      case 'fleet':
        return <FleetModule />;
      case 'drivers':
        return <DriversModule />;
      case 'trips':
        return <TripsGpsModule initialMode="trips" />;
      case 'gps':
        return <TripsGpsModule initialMode="gps" />;
      case 'marketplace':
        return <MarketplaceModule />;
      case 'expenses':
        return <ExpensesFuelModule initialTab="expenses" />;
      case 'fuel':
        return <ExpensesFuelModule initialTab="fuel" />;
      case 'ai':
        return <AiAssistantModule />;
      case 'analytics':
        return <AnalyticsModule />;
      case 'subscriptions':
        return <SubscriptionsModule />;
      case 'notifications':
        return <NotificationsSettingsModule initialTab="notifications" />;
      case 'settings':
        return <NotificationsSettingsModule initialTab="settings" />;
      case 'driver_home':
        return <DriverPanel />;
      case 'cargo_home':
        return <CargoProviderPanel />;
      default:
        return <OverviewModule onNavigate={(tab) => setActiveTab(tab)} />;
    }
  };

  if (!isDemoMode && profile?.suspended) {
    return (
      <div className="min-h-screen bg-[#060B16] text-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-[#0B1426] p-7 text-center space-y-4 shadow-2xl">
          <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
          </div>
          <h1 className="text-xl font-bold text-white">Account Suspended</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Your FleetMind account ({profile.email}) is currently suspended by platform administration. Please contact support@fleetmind.in for review.
          </p>
          <button
            type="button"
            onClick={() => {
              void logout();
              onGoHome();
            }}
            className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2.5 text-xs font-semibold text-white transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060B16] text-slate-100 flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#070D1A] border-r border-slate-800/90 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 overflow-y-auto">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="rounded-lg bg-white px-1.5 py-1 shadow-sm inline-flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                  alt="FleetMind Logo"
                  className="h-7 w-auto object-contain"
                />
              </span>
              <div>
                <span className="font-display font-bold text-base tracking-tight text-white block">
                  FleetMind
                </span>
                <span className="text-[10px] text-orange-400 font-medium block">
                  Smarter Logistics
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="mt-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.id === 'notifications' && unreadCount > 0 && (
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        isActive ? 'text-white' : 'text-orange-400'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account footer */}
        <div className="p-4 border-t border-slate-800/80 space-y-3 text-xs">
          {isDemoMode && (
            <label className="block md:hidden">
              <span className="text-[11px] text-slate-400 block mb-1">Switch Demo Role</span>
              <select
                aria-label="Switch mobile demo account role"
                value={role}
                onChange={(e) => {
                  switchDemoRole(e.target.value as UserRole);
                  setSidebarOpen(false);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1426] px-2.5 py-1.5 text-xs font-medium text-white"
              >
                <option value="transporter">Transporter</option>
                <option value="truck_owner">Truck Owner</option>
                <option value="driver">Driver</option>
                <option value="cargo_provider">Cargo Provider</option>
              </select>
            </label>
          )}
          <div className="rounded-lg bg-[#0B1426] border border-slate-800 p-3">
            <p className="font-semibold text-white truncate">{profile?.displayName || 'User'}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {profile?.companyName || profile?.email}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-orange-400">
              {role.replace('_', ' ')} {isDemoMode ? '· Demo' : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void logout();
              onGoHome();
            }}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 hover:border-red-500/50 hover:text-red-300 py-2 font-medium text-slate-300 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isDemoMode ? 'Exit Demo Workspace' : 'Sign Out'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: 3 clean zones */}
        <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070D1A]/95 backdrop-blur px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Zone 1: Mobile Menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="truncate">
              <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                {activeNav?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          {/* Zone 2: Demo Role Switcher (when in Interactive Demo Mode) */}
          <div className="hidden md:flex items-center gap-2">
            {isDemoMode && (
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <span>Demo Role:</span>
                <select
                  aria-label="Switch demo account role"
                  value={role}
                  onChange={(e) => switchDemoRole(e.target.value as UserRole)}
                  className="rounded-lg border border-slate-700 bg-[#0B1426] px-2.5 py-1 text-xs font-medium text-white"
                >
                  <option value="transporter">Transporter</option>
                  <option value="truck_owner">Truck Owner</option>
                  <option value="driver">Driver</option>
                  <option value="cargo_provider">Cargo Provider</option>
                </select>
              </label>
            )}
          </div>

          {/* Zone 3: Quick Notifications & Home */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className="relative rounded-lg border border-slate-800 bg-[#0B1426] p-2 text-slate-300 hover:text-white"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-orange-500 px-1.5 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="rounded-lg border border-slate-800 bg-[#0B1426] hover:border-orange-500/50 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              Homepage
            </button>
          </div>
        </header>

        {/* Active Module Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-4">
          {!isDemoMode && firebaseUser && !emailVerified && (
            <div
              role="status"
              className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <MailWarning className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Verify your email address (<strong>{firebaseUser.email}</strong>) using the link sent to your inbox to unlock full cloud writes.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={checkingVerification}
                  onClick={async () => {
                    setCheckingVerification(true);
                    try {
                      await refreshEmailVerification();
                    } finally {
                      setCheckingVerification(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 px-3 py-1.5 font-semibold text-slate-950 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingVerification ? 'animate-spin' : ''}`} />
                  {checkingVerification ? 'Checking...' : "I've Verified"}
                </button>
                <button
                  type="button"
                  onClick={() => void resendVerification()}
                  className="rounded-lg border border-amber-500/40 hover:bg-amber-500/20 px-3 py-1.5 font-medium text-amber-100"
                >
                  Resend Email
                </button>
              </div>
            </div>
          )}
          <DashboardErrorBoundary>{renderActiveContent()}</DashboardErrorBoundary>
        </main>
      </div>

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-xl border px-4 py-3 text-xs shadow-xl flex items-center justify-between gap-3 ${
                t.type === 'error'
                  ? 'border-red-500/50 bg-[#1B0E14] text-red-200'
                  : t.type === 'success'
                  ? 'border-emerald-500/50 bg-[#0B1E1A] text-emerald-200'
                  : 'border-orange-500/50 bg-[#0B1426] text-slate-100'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
