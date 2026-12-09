import React, { Component, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Building2,
  CreditCard,
  Fuel,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Package,
  RefreshCw,
  Route,
  ScrollText,
  Settings,
  Store,
  Truck,
  UserCheck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { ADMIN_EMAIL } from '../../lib/supabase';
import { AdminEntitiesSection } from './AdminEntitiesSection';
import { AdminExpensesFuelAuditSection } from './AdminExpensesFuelAuditSection';
import { AdminFleetTripsMarketplace } from './AdminFleetTripsMarketplace';
import { AdminIndiaAnalyticsSection } from './AdminIndiaAnalyticsSection';
import { AdminIntelligenceSection } from './AdminIntelligenceSection';
import { AdminOverviewSection } from './AdminOverviewSection';
import { AdminRevenueSection } from './AdminRevenueSection';
import { AdminSupportNotificationsSettings } from './AdminSupportNotificationsSettings';
import { AdminUsersSection } from './AdminUsersSection';

class AdminErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err: Error) {
    return { hasError: true, message: err.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6 text-xs text-red-200">
          <p className="font-bold text-white">Control module failed to render</p>
          <p className="mt-1">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 rounded-lg bg-orange-500 px-3 py-1.5 font-semibold text-white"
          >
            Recover View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'transporters'
  | 'truck_owners'
  | 'drivers'
  | 'cargo_providers'
  | 'vehicles'
  | 'trips'
  | 'marketplace'
  | 'expenses_fuel'
  | 'revenue'
  | 'intelligence'
  | 'india_analytics'
  | 'support'
  | 'notifications'
  | 'audit_inquiries'
  | 'settings';

const NAV_ITEMS: { id: AdminSectionId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'transporters', label: 'Transporters', icon: Building2 },
  { id: 'truck_owners', label: 'Truck Owners', icon: Warehouse },
  { id: 'drivers', label: 'Truck Drivers', icon: UserCheck },
  { id: 'cargo_providers', label: 'Cargo Providers', icon: Package },
  { id: 'vehicles', label: 'Vehicle Management', icon: Truck },
  { id: 'trips', label: 'Trip Management', icon: Route },
  { id: 'marketplace', label: 'Marketplace', icon: Store },
  { id: 'expenses_fuel', label: 'Expenses & Fuel', icon: Fuel },
  { id: 'revenue', label: 'Revenue & Subscriptions', icon: CreditCard },
  { id: 'intelligence', label: 'AI Intelligence', icon: Bot },
  { id: 'india_analytics', label: 'India Analytics', icon: Globe2 },
  { id: 'support', label: 'Complaints & Support', icon: MessageSquareWarning },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'audit_inquiries', label: 'Audit Logs & Inquiries', icon: ScrollText },
  { id: 'settings', label: 'Admin Settings', icon: Settings },
];

export const SuperAdminShell: React.FC<{ onGoMain: () => void }> = ({ onGoMain }) => {
  const {
    authUser,
    profile,
    adminSessionInfo,
    loadingData,
    auditLogs,
    tickets,
    toasts,
    dismissToast,
    refreshAdminWorkspace,
    adminLogout,
  } = useFleet();

  const ceoLabel = profile?.profileLabel || adminSessionInfo?.profileLabel || 'CEO – FleetMind';

  const [section, setSection] = useState<AdminSectionId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const openTicketsCount = tickets.filter((t) => t.status !== 'resolved').length;
  const activeNav = NAV_ITEMS.find((i) => i.id === section) || NAV_ITEMS[0];

  const renderSection = () => {
    switch (section) {
      case 'overview':
        return <AdminOverviewSection onNavigate={(s) => setSection(s as AdminSectionId)} />;
      case 'users':
        return <AdminUsersSection />;
      case 'transporters':
        return <AdminEntitiesSection mode="transporters" />;
      case 'truck_owners':
        return <AdminEntitiesSection mode="truck_owners" />;
      case 'drivers':
        return <AdminEntitiesSection mode="drivers" />;
      case 'cargo_providers':
        return <AdminEntitiesSection mode="cargo_providers" />;
      case 'vehicles':
        return <AdminFleetTripsMarketplace mode="vehicles" />;
      case 'trips':
        return <AdminFleetTripsMarketplace mode="trips" />;
      case 'marketplace':
        return <AdminFleetTripsMarketplace mode="marketplace" />;
      case 'expenses_fuel':
        return <AdminExpensesFuelAuditSection mode="expenses_fuel" />;
      case 'revenue':
        return <AdminRevenueSection />;
      case 'intelligence':
        return <AdminIntelligenceSection />;
      case 'india_analytics':
        return <AdminIndiaAnalyticsSection />;
      case 'support':
        return <AdminSupportNotificationsSettings mode="support" />;
      case 'notifications':
        return <AdminSupportNotificationsSettings mode="notifications" />;
      case 'audit_inquiries':
        return <AdminExpensesFuelAuditSection mode="audit_inquiries" />;
      case 'settings':
        return <AdminSupportNotificationsSettings mode="settings" />;
      default:
        return <AdminOverviewSection onNavigate={(s) => setSection(s as AdminSectionId)} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#050914] text-slate-100 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* 15-Section Executive Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-[#070C18] border-r border-slate-800/90 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 overflow-y-auto">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-white px-1.5 py-1 shadow-sm shrink-0 flex items-center justify-center">
                <img
                  src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                  alt="FleetMind Logo"
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div>
                <span className="font-bold text-sm text-white block tracking-tight">
                  FleetMind Control
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider text-orange-400 block">
                  {ceoLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-slate-400 hover:text-white"
              aria-label="Close admin sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav aria-label="Super Admin Navigation" className="mt-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'support' && openTicketsCount > 0 && (
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        isActive ? 'text-white' : 'text-amber-400'
                      }`}
                    >
                      {openTicketsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3 text-xs">
          <div className="rounded-xl bg-[#0A1120] border border-slate-800 p-3">
            <p className="font-bold text-white truncate">{ceoLabel}</p>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {authUser?.email || adminSessionInfo?.email || ADMIN_EMAIL}
            </p>
            <p className="text-[10px] font-mono uppercase tracking-wider text-orange-400 mt-1">
              Verified · super_admin
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void adminLogout();
              onGoMain();
            }}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 hover:border-red-500/50 hover:text-red-300 py-2 font-medium text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout Admin Session
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#070C18]/95 backdrop-blur px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg border border-slate-800 p-1.5 text-slate-300 hover:text-white"
              aria-label="Open admin menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 truncate">
              <BarChart3 className="w-4 h-4 text-orange-400 hidden sm:block" />
              <h1 className="text-sm sm:text-base font-bold text-white truncate">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden xl:inline-flex items-center rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-300">
              {ceoLabel}
            </span>
            <button
              type="button"
              onClick={() => void refreshAdminWorkspace()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0A1120] hover:border-orange-500/50 px-2.5 py-1 text-[11px] font-medium text-slate-200"
              title="Refresh live Supabase platform metrics"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-orange-400 ${loadingData ? 'animate-spin' : ''}`} />
              Sync Live DB
            </button>
            <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0A1120] px-2.5 py-1 text-[11px] font-mono text-slate-300">
              <Activity className="w-3.5 h-3.5 text-orange-400" />
              {auditLogs.length} Audit Events
            </span>
            <button
              type="button"
              onClick={onGoMain}
              className="rounded-lg border border-slate-800 bg-[#0A1120] hover:border-orange-500/50 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              Main Site
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <AdminErrorBoundary>{renderSection()}</AdminErrorBoundary>
        </main>
      </div>

      {/* Toast Notifications */}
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
                  : 'border-orange-500/50 bg-[#0A1120] text-slate-100'
              }`}
            >
              <span>{t.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss toast"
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
