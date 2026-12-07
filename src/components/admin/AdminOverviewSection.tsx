import React, { useMemo, useState } from 'react';
import {
  Activity,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  IndianRupee,
  Package,
  Route,
  TrendingUp,
  Truck as TruckIcon,
  UserCheck,
  Users,
  Warehouse,
} from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import {
  buildAdminActivityFeed,
  buildAdminExecutiveReportCsv,
  computeGrowthTimeline,
  computeIndiaStateAnalytics,
  computeRevenueAnalytics,
  computeSuperAdminKPIs,
  type ActivityFeedItem,
  type AdminDatePreset,
} from '../../utils/adminAnalytics';
import { triggerCsvDownload } from '../../utils/csvDownload';

const DATE_PRESETS: { id: AdminDatePreset; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
];

export const AdminOverviewSection: React.FC<{ onNavigate: (section: string) => void }> = ({ onNavigate }) => {
  const {
    allUsers,
    transporters,
    trucks,
    drivers,
    cargoListings,
    bookings,
    trips,
    payments,
    allSubscriptions,
    auditLogs,
    adminRecordExport,
  } = useFleet();

  const [preset, setPreset] = useState<AdminDatePreset>('all');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [activityFilter, setActivityFilter] = useState<string>('all');
  const [growthMetric, setGrowthMetric] = useState<'registrations' | 'tripsCount' | 'revenueInr' | 'trucksAdded'>(
    'registrations'
  );

  const kpis = useMemo(
    () =>
      computeSuperAdminKPIs({
        users: allUsers,
        transporters,
        trucks,
        drivers,
        cargoListings,
        bookings,
        trips,
        payments,
        subscriptions: allSubscriptions,
        dateFilter: { preset, startDate, endDate },
      }),
    [allUsers, transporters, trucks, drivers, cargoListings, bookings, trips, payments, allSubscriptions, preset, startDate, endDate]
  );

  const revenue = useMemo(
    () => computeRevenueAnalytics(allSubscriptions, payments, allUsers),
    [allSubscriptions, payments, allUsers]
  );

  const activityFeed = useMemo(
    () =>
      buildAdminActivityFeed({
        users: allUsers,
        transporters,
        trucks,
        cargoListings,
        bookings,
        trips,
        payments,
        auditLogs,
      }),
    [allUsers, transporters, trucks, cargoListings, bookings, trips, payments, auditLogs]
  );

  const filteredFeed = useMemo(() => {
    if (activityFilter === 'all') return activityFeed.slice(0, 18);
    return activityFeed.filter((item) => item.category === activityFilter).slice(0, 18);
  }, [activityFeed, activityFilter]);

  const stateAnalytics = useMemo(
    () =>
      computeIndiaStateAnalytics({
        users: allUsers,
        transporters,
        trucks,
        drivers,
        trips,
      }),
    [allUsers, transporters, trucks, drivers, trips]
  );

  const growthTimeline = useMemo(
    () =>
      computeGrowthTimeline({
        users: allUsers,
        trucks,
        trips,
        payments,
      }),
    [allUsers, trucks, trips, payments]
  );

  const handleExportExecutiveCsv = async () => {
    const csv = buildAdminExecutiveReportCsv({
      kpis,
      revenue,
      stateAnalytics,
    });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`fleetmind-executive-report-${stamp}.csv`, csv);
    await adminRecordExport('executive_platform_report', stateAnalytics.length + 16);
  };

  const kpiCards = [
    {
      label: 'Total Registered Users',
      value: kpis.totalUsers,
      sub: `${kpis.activeUsers} Active · ${kpis.inactiveUsers} Inactive`,
      icon: Users,
      accent: 'text-white',
      nav: 'users',
    },
    { label: 'Total Transporters', value: kpis.totalTransporters, icon: Building2, accent: 'text-orange-400', nav: 'transporters' },
    { label: 'Total Truck Owners', value: kpis.totalTruckOwners, icon: Warehouse, accent: 'text-sky-400', nav: 'truck_owners' },
    { label: 'Total Truck Drivers', value: kpis.totalDrivers, icon: UserCheck, accent: 'text-emerald-400', nav: 'drivers' },
    { label: 'Total Cargo Providers', value: kpis.totalCargoProviders, icon: Package, accent: 'text-indigo-400', nav: 'cargo_providers' },
    { label: 'Total Registered Trucks', value: kpis.totalTrucks, icon: TruckIcon, accent: 'text-white', nav: 'vehicles' },
    { label: 'Total Active Vehicles', value: kpis.activeVehicles, icon: TruckIcon, accent: 'text-emerald-400', nav: 'vehicles' },
    { label: 'Total Active Trips', value: kpis.activeTrips, icon: Route, accent: 'text-orange-400', nav: 'trips' },
    { label: 'Total Marketplace Listings', value: kpis.marketplaceListings, icon: Package, accent: 'text-amber-400', nav: 'marketplace' },
    { label: 'Total Completed Bookings', value: kpis.completedBookings, icon: CheckCircle2, accent: 'text-emerald-400', nav: 'marketplace' },
    {
      label: 'Total Platform Revenue',
      value: `₹${kpis.totalPlatformRevenueInr.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      accent: 'text-orange-400',
      nav: 'revenue',
    },
    {
      label: 'Monthly Subscription Revenue',
      value: `₹${kpis.monthlySubscriptionRevenueInr.toLocaleString('en-IN')}`,
      icon: CreditCard,
      accent: 'text-emerald-400',
      nav: 'revenue',
    },
  ];

  const categoryBadge = (cat: ActivityFeedItem['category']) => {
    switch (cat) {
      case 'admin_audit':
        return 'bg-red-500/15 text-red-300 border-red-500/30';
      case 'subscription_purchase':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'verification_request':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'booking_request':
      case 'completed_trip':
        return 'bg-orange-500/15 text-orange-300 border-orange-500/30';
      default:
        return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Filters */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Executive Platform Overview</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time metrics across users, vehicles, corridors, marketplace bookings, and SaaS billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportExecutiveCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 text-[11px] font-semibold text-orange-300"
          >
            <Download className="w-3.5 h-3.5" />
            Export Platform Report (CSV)
          </button>
          <Calendar className="w-4 h-4 text-orange-400 hidden sm:block ml-1" />
          <div className="flex flex-wrap gap-1.5">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  preset === p.id
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-800 bg-[#050914] text-slate-300 hover:border-slate-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                aria-label="Custom filter start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#050914] px-2 py-1 text-[11px] text-white"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                aria-label="Custom filter end date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#050914] px-2 py-1 text-[11px] text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* 12 Dynamic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.nav)}
              className="text-left rounded-2xl border border-slate-800 bg-[#0A1120] hover:border-orange-500/40 p-4 transition-colors group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-400 group-hover:text-slate-200">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-orange-400/80" />
              </div>
              <p className={`mt-2.5 text-2xl font-bold font-mono tabular-nums ${card.accent}`}>
                {card.value}
              </p>
              {'sub' in card && card.sub && (
                <p className="mt-1 text-[11px] font-mono text-slate-400">{card.sub}</p>
              )}
            </button>
          );
        })}
      </div>

      {/* User Registrations, Active/Inactive Split & Growth Analytics Chart */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-white">User Registrations & Platform Growth Analytics</h3>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Active Users: <strong className="text-emerald-400 font-mono">{kpis.activeUsers}</strong> · Inactive / Suspended:{' '}
              <strong className="text-amber-400 font-mono">{kpis.inactiveUsers}</strong> · Timeline points:{' '}
              <strong className="text-white font-mono">{growthTimeline.length}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'registrations', label: 'User Registrations' },
                { id: 'trucksAdded', label: 'Trucks Added' },
                { id: 'tripsCount', label: 'Trips Logged' },
                { id: 'revenueInr', label: 'Revenue (₹)' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setGrowthMetric(m.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  growthMetric === m.id
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-800 bg-[#050914] text-slate-300 hover:border-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {growthTimeline.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#050914] p-8 text-center text-xs text-slate-400">
            No dated registrations, fleet records, or trips recorded yet in the database.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-[#050914] p-4">
            {(() => {
              const recent = growthTimeline.slice(-10);
              const maxVal = Math.max(1, ...recent.map((pt) => Number(pt[growthMetric] || 0)));
              const chartW = 760;
              const chartH = 180;
              const barGap = chartW / recent.length;
              const barW = Math.min(44, Math.max(18, barGap * 0.56));
              const polylinePts = recent
                .map((pt, idx) => {
                  const x = idx * barGap + barGap / 2;
                  const val = Number(pt[growthMetric] || 0);
                  const y = chartH - 28 - (val / maxVal) * (chartH - 50);
                  return `${x},${y}`;
                })
                .join(' ');

              return (
                <div className="space-y-3">
                  <svg
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    role="img"
                    aria-label="Platform growth and registration analytics chart"
                    className="w-full h-44 overflow-visible"
                  >
                    {[0.25, 0.5, 0.75, 1].map((step) => {
                      const y = chartH - 28 - step * (chartH - 50);
                      return (
                        <line
                          key={step}
                          x1={0}
                          x2={chartW}
                          y1={y}
                          y2={y}
                          stroke="#1E293B"
                          strokeDasharray="3 4"
                        />
                      );
                    })}
                    {recent.map((pt, idx) => {
                      const val = Number(pt[growthMetric] || 0);
                      const barH = Math.max(4, (val / maxVal) * (chartH - 50));
                      const x = idx * barGap + (barGap - barW) / 2;
                      const y = chartH - 28 - barH;
                      const formattedVal =
                        growthMetric === 'revenueInr'
                          ? `₹${val >= 1000 ? `${Math.round(val / 1000)}k` : val}`
                          : String(val);
                      return (
                        <g key={pt.period}>
                          <rect
                            x={x}
                            y={y}
                            width={barW}
                            height={barH}
                            rx={5}
                            fill="#F97316"
                            fillOpacity={0.28}
                            stroke="#F97316"
                            strokeWidth={1.2}
                          />
                          <text
                            x={x + barW / 2}
                            y={y - 6}
                            textAnchor="middle"
                            fill="#FDBA74"
                            fontSize={10}
                            fontFamily="monospace"
                          >
                            {formattedVal}
                          </text>
                          <text
                            x={x + barW / 2}
                            y={chartH - 8}
                            textAnchor="middle"
                            fill="#94A3B8"
                            fontSize={10}
                            fontFamily="monospace"
                          >
                            {pt.period.slice(5)}
                          </text>
                        </g>
                      );
                    })}
                    {recent.length > 1 && (
                      <polyline
                        fill="none"
                        stroke="#FB923C"
                        strokeWidth={2}
                        points={polylinePts}
                      />
                    )}
                  </svg>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Tier Distribution + Platform Activity Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Subscription Tier Breakdown */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Subscription Tier Adoption</h3>
            <button
              type="button"
              onClick={() => onNavigate('revenue')}
              className="text-[11px] font-semibold text-orange-400 hover:underline"
            >
              View Revenue →
            </button>
          </div>
          <div className="space-y-3">
            {revenue.planDistribution.map((row) => {
              const pct = allUsers.length > 0 ? Math.round((row.count / allUsers.length) * 100) : 0;
              return (
                <div key={row.planId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200 uppercase">{row.planId}</span>
                    <span className="font-mono text-slate-400">
                      {row.count} accounts · ₹{row.mrrInr.toLocaleString('en-IN')}/mo
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-orange-500"
                      style={{ width: `${Math.max(pct, row.count > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-800 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-[#050914] p-3 border border-slate-800/70">
              <span className="text-slate-400 block text-[11px]">Paid Accounts</span>
              <span className="text-base font-bold font-mono text-white mt-0.5 block">
                {revenue.paidPlanUsers}
              </span>
            </div>
            <div className="rounded-xl bg-[#050914] p-3 border border-slate-800/70">
              <span className="text-slate-400 block text-[11px]">Pending Refunds</span>
              <span className="text-base font-bold font-mono text-amber-400 mt-0.5 block">
                {revenue.refundRequests}
              </span>
            </div>
          </div>
        </div>

        {/* Platform Activity Monitor */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-white">Platform Activity Monitor</h3>
            </div>
            <select
              aria-label="Filter activity monitor events"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1 text-[11px] text-slate-200"
            >
              <option value="all">All Platform Events</option>
              <option value="user_registration">User Registrations</option>
              <option value="verification_request">Verification Requests</option>
              <option value="transporter_registration">Transporter Listings</option>
              <option value="truck_listing">Truck Listings</option>
              <option value="cargo_listing">Cargo Listings</option>
              <option value="booking_request">Booking Requests</option>
              <option value="completed_trip">Completed Trips</option>
              <option value="subscription_purchase">Subscription Purchases</option>
              <option value="admin_audit">Admin Audit Logs</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
            {filteredFeed.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No events recorded in this category.</p>
            ) : (
              filteredFeed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800/80 bg-[#050914] px-3.5 py-2.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${categoryBadge(
                          item.category
                        )}`}
                      >
                        {item.category.replace(/_/g, ' ')}
                      </span>
                      <p className="text-xs font-semibold text-white truncate">{item.title}</p>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{item.detail}</p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {item.timestamp.slice(0, 10)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
