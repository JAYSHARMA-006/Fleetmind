import type {
  AuditLog,
  Booking,
  CargoListing,
  Driver,
  PaymentRecord,
  PlanId,
  SubscriptionState,
  TransporterDirectoryEntry,
  Trip,
  Truck,
  UserProfile,
} from '../types/fleet';

export type AdminDatePreset = 'today' | '7d' | '30d' | '90d' | 'year' | 'all' | 'custom';

export interface AdminDateFilter {
  preset: AdminDatePreset;
  startDate?: string;
  endDate?: string;
  referenceDate?: Date;
}

export interface SuperAdminKPIs {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalTransporters: number;
  totalTruckOwners: number;
  totalDrivers: number;
  totalCargoProviders: number;
  totalTrucks: number;
  activeVehicles: number;
  activeTrips: number;
  marketplaceListings: number;
  completedBookings: number;
  totalPlatformRevenueInr: number;
  monthlySubscriptionRevenueInr: number;
}

export interface GrowthTimelinePoint {
  period: string;
  registrations: number;
  trucksAdded: number;
  tripsCount: number;
  revenueInr: number;
}

export interface RevenueAnalytics {
  totalSubscriptionRevenueInr: number;
  mrrInr: number;
  activeSubscriptions: number;
  freePlanUsers: number;
  paidPlanUsers: number;
  cancelledSubscriptions: number;
  failedPayments: number;
  refundRequests: number;
  planDistribution: { planId: PlanId; count: number; mrrInr: number }[];
}

export interface StateAnalyticsRow {
  state: string;
  transporters: number;
  trucks: number;
  drivers: number;
  cargoProviders: number;
  activeTrips: number;
}

export interface ActivityFeedItem {
  id: string;
  category:
    | 'user_registration'
    | 'transporter_registration'
    | 'truck_listing'
    | 'cargo_listing'
    | 'booking_request'
    | 'completed_trip'
    | 'subscription_purchase'
    | 'verification_request'
    | 'admin_audit';
  title: string;
  detail: string;
  timestamp: string;
}

const CITY_TO_STATE: Record<string, string> = {
  jaipur: 'Rajasthan',
  udaipur: 'Rajasthan',
  jodhpur: 'Rajasthan',
  kota: 'Rajasthan',
  delhi: 'Delhi NCR',
  'new delhi': 'Delhi NCR',
  gurugram: 'Haryana',
  faridabad: 'Haryana',
  mumbai: 'Maharashtra',
  'navi mumbai': 'Maharashtra',
  pune: 'Maharashtra',
  nagpur: 'Maharashtra',
  nashik: 'Maharashtra',
  ahmedabad: 'Gujarat',
  surat: 'Gujarat',
  vadodara: 'Gujarat',
  rajkot: 'Gujarat',
  bengaluru: 'Karnataka',
  bangalore: 'Karnataka',
  mysuru: 'Karnataka',
  chennai: 'Tamil Nadu',
  coimbatore: 'Tamil Nadu',
  hyderabad: 'Telangana',
  kolkata: 'West Bengal',
  ludhiana: 'Punjab',
  chandigarh: 'Punjab',
  indore: 'Madhya Pradesh',
  bhopal: 'Madhya Pradesh',
  lucknow: 'Uttar Pradesh',
  kanpur: 'Uttar Pradesh',
  noida: 'Uttar Pradesh',
  patna: 'Bihar',
  kochi: 'Kerala',
  visakhapatnam: 'Andhra Pradesh',
};

export function resolveIndianState(explicitState?: string, cityOrLocation?: string): string | null {
  if (explicitState && explicitState.trim()) return explicitState.trim();
  if (!cityOrLocation) return null;
  const lower = cityOrLocation.trim().toLowerCase();
  if (CITY_TO_STATE[lower]) return CITY_TO_STATE[lower];
  const matched = Object.keys(CITY_TO_STATE).find((c) => lower.includes(c));
  return matched ? CITY_TO_STATE[matched] : null;
}

export function isTimestampInAdminWindow(dateStr: string | undefined, filter: AdminDateFilter): boolean {
  if (filter.preset === 'all') return true;
  if (!dateStr) return true;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return true;

  const ref = filter.referenceDate ? new Date(filter.referenceDate) : new Date();
  const refDayStart = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const itemDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());

  if (filter.preset === 'today') {
    return itemDay.getTime() === refDayStart.getTime();
  }
  if (filter.preset === '7d' || filter.preset === '30d' || filter.preset === '90d') {
    const days = filter.preset === '7d' ? 7 : filter.preset === '30d' ? 30 : 90;
    const cutoff = new Date(refDayStart);
    cutoff.setDate(cutoff.getDate() - days);
    return itemDay >= cutoff && itemDay <= refDayStart;
  }
  if (filter.preset === 'year') {
    return parsed.getFullYear() === ref.getFullYear();
  }
  if (filter.preset === 'custom') {
    const isoDay = parsed.toISOString().slice(0, 10);
    const startOk = !filter.startDate || isoDay >= filter.startDate;
    const endOk = !filter.endDate || isoDay <= filter.endDate;
    return startOk && endOk;
  }
  return true;
}

export function computeSuperAdminKPIs(params: {
  users: UserProfile[];
  transporters: TransporterDirectoryEntry[];
  trucks: Truck[];
  drivers: Driver[];
  cargoListings: CargoListing[];
  bookings: Booking[];
  trips: Trip[];
  payments: PaymentRecord[];
  subscriptions: SubscriptionState[];
  dateFilter?: AdminDateFilter;
}): SuperAdminKPIs {
  const filter = params.dateFilter ?? { preset: 'all' };

  const users = params.users.filter((u) => isTimestampInAdminWindow(u.createdAt, filter));
  const trucks = params.trucks.filter((t) => isTimestampInAdminWindow(t.createdAt, filter));
  const drivers = params.drivers.filter((d) => isTimestampInAdminWindow(d.createdAt, filter));
  const cargoListings = params.cargoListings.filter((l) => isTimestampInAdminWindow(l.createdAt || l.pickupDate, filter));
  const bookings = params.bookings.filter((b) => isTimestampInAdminWindow(b.createdAt, filter));
  const trips = params.trips.filter((t) => isTimestampInAdminWindow(t.pickupDate || t.createdAt, filter));
  const payments = params.payments.filter((p) => isTimestampInAdminWindow(p.createdAt, filter));

  const totalTransporters = Math.max(
    users.filter((u) => u.role === 'transporter').length,
    filter.preset === 'all' ? params.transporters.length : 0
  );
  const totalTruckOwners = users.filter((u) => u.role === 'truck_owner').length;
  const totalDrivers = Math.max(users.filter((u) => u.role === 'driver').length, drivers.length);
  const totalCargoProviders = users.filter((u) => u.role === 'cargo_provider').length;

  const activeVehicles = trucks.filter(
    (t) => t.availabilityStatus === 'Available' || t.availabilityStatus === 'On Trip'
  ).length;
  const activeTrips = trips.filter(
    (t) => t.status === 'scheduled' || t.status === 'picked_up' || t.status === 'in_transit'
  ).length;

  const completedBookings = bookings.filter((b) => b.status === 'completed' || b.status === 'confirmed').length;

  const freightGmv = trips
    .filter((t) => t.status !== 'cancelled')
    .reduce((sum, t) => sum + Number(t.revenueInr || 0), 0);
  const subPaymentsInr = payments
    .filter((p) => p.status === 'sandbox_verified' && p.refundStatus !== 'approved')
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);

  const monthlySubscriptionRevenueInr = params.subscriptions
    .filter((s) => s.status === 'active')
    .reduce((sum, s) => {
      const monthly = s.billingCycle === 'annual' ? Math.round(Number(s.amountInr || 0) / 12) : Number(s.amountInr || 0);
      return sum + monthly;
    }, 0);

  const activeUsers = users.filter((u) => !u.suspended).length;
  const inactiveUsers = users.filter((u) => u.suspended).length;

  return {
    totalUsers: users.length,
    activeUsers,
    inactiveUsers,
    totalTransporters,
    totalTruckOwners,
    totalDrivers,
    totalCargoProviders,
    totalTrucks: trucks.length,
    activeVehicles,
    activeTrips,
    marketplaceListings: cargoListings.length,
    completedBookings,
    totalPlatformRevenueInr: freightGmv + subPaymentsInr,
    monthlySubscriptionRevenueInr,
  };
}

export function computeRevenueAnalytics(
  subscriptions: SubscriptionState[],
  payments: PaymentRecord[],
  users: UserProfile[]
): RevenueAnalytics {
  const totalSubscriptionRevenueInr = payments
    .filter((p) => p.status === 'sandbox_verified' && p.refundStatus !== 'approved')
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);

  const mrrInr = subscriptions
    .filter((s) => s.status === 'active')
    .reduce(
      (sum, s) =>
        sum + (s.billingCycle === 'annual' ? Math.round(Number(s.amountInr || 0) / 12) : Number(s.amountInr || 0)),
      0
    );

  const activeSubscriptions = subscriptions.filter((s) => s.status === 'active').length;
  const cancelledSubscriptions = subscriptions.filter((s) => s.status === 'cancelled').length;
  const failedPayments = payments.filter((p) => p.status === 'failed').length;
  const refundRequests = payments.filter((p) => p.refundStatus === 'requested').length;

  const freePlanUsers = users.filter((u) => u.subscriptionPlan === 'free').length;
  const paidPlanUsers = users.filter((u) => u.subscriptionPlan !== 'free').length;

  const plans: PlanId[] = ['free', 'starter', 'growth', 'business', 'enterprise'];
  const planDistribution = plans.map((planId) => {
    const matchingUsers = users.filter((u) => u.subscriptionPlan === planId).length;
    const planMrr = subscriptions
      .filter((s) => s.planId === planId && s.status === 'active')
      .reduce((sum, s) => sum + Number(s.amountInr || 0), 0);
    return { planId, count: matchingUsers, mrrInr: planMrr };
  });

  return {
    totalSubscriptionRevenueInr,
    mrrInr,
    activeSubscriptions,
    freePlanUsers,
    paidPlanUsers,
    cancelledSubscriptions,
    failedPayments,
    refundRequests,
    planDistribution,
  };
}

export function computeIndiaStateAnalytics(params: {
  users: UserProfile[];
  transporters: TransporterDirectoryEntry[];
  trucks: Truck[];
  drivers: Driver[];
  trips: Trip[];
}): StateAnalyticsRow[] {
  const map: Record<string, StateAnalyticsRow> = {};

  const ensure = (state: string) => {
    if (!map[state]) {
      map[state] = {
        state,
        transporters: 0,
        trucks: 0,
        drivers: 0,
        cargoProviders: 0,
        activeTrips: 0,
      };
    }
    return map[state];
  };

  const transporterOwnerIdsCounted = new Set<string>();
  for (const t of params.transporters) {
    const st = resolveIndianState(t.state, t.city);
    if (st) {
      ensure(st).transporters += 1;
      transporterOwnerIdsCounted.add(t.ownerId);
    }
  }

  for (const u of params.users) {
    const st = resolveIndianState(u.state, u.city);
    if (!st) continue;
    if (u.role === 'transporter' && !transporterOwnerIdsCounted.has(u.uid)) {
      ensure(st).transporters += 1;
    } else if (u.role === 'cargo_provider') {
      ensure(st).cargoProviders += 1;
    }
  }

  for (const tk of params.trucks) {
    const st = resolveIndianState(undefined, tk.currentLocation);
    if (st) ensure(st).trucks += 1;
  }

  const userStateById = new Map<string, string>();
  for (const u of params.users) {
    const st = resolveIndianState(u.state, u.city);
    if (st) userStateById.set(u.uid, st);
  }

  for (const dr of params.drivers) {
    const st = resolveIndianState(dr.state, undefined) || userStateById.get(dr.ownerId) || null;
    if (st) ensure(st).drivers += 1;
  }

  for (const tr of params.trips) {
    if (tr.status === 'delivered' || tr.status === 'cancelled') continue;
    const st = resolveIndianState(undefined, tr.origin);
    if (st) ensure(st).activeTrips += 1;
  }

  return Object.values(map).sort(
    (a, b) =>
      b.transporters + b.trucks + b.activeTrips - (a.transporters + a.trucks + a.activeTrips)
  );
}

export function buildAdminActivityFeed(params: {
  users: UserProfile[];
  transporters: TransporterDirectoryEntry[];
  trucks: Truck[];
  cargoListings: CargoListing[];
  bookings: Booking[];
  trips: Trip[];
  payments: PaymentRecord[];
  auditLogs: AuditLog[];
}): ActivityFeedItem[] {
  const items: ActivityFeedItem[] = [];

  for (const u of params.users) {
    items.push({
      id: `act-usr-${u.uid}`,
      category: u.verified ? 'user_registration' : 'verification_request',
      title: u.verified ? `User Registered: ${u.displayName}` : `Verification Pending: ${u.displayName}`,
      detail: `${u.role.replace('_', ' ')} · ${u.city || 'India'}`,
      timestamp: u.createdAt || '2026-12-01T00:00:00Z',
    });
  }

  for (const t of params.transporters) {
    items.push({
      id: `act-trp-${t.id}`,
      category: 'transporter_registration',
      title: `Transporter Listed: ${t.companyName}`,
      detail: `${t.city} · ${t.fleetSize} vehicles · ${t.verified ? 'Verified' : 'Pending Verification'}`,
      timestamp: t.createdAt || '2026-12-02T00:00:00Z',
    });
  }

  for (const tk of params.trucks) {
    items.push({
      id: `act-trk-${tk.id}`,
      category: 'truck_listing',
      title: `Truck Registered: ${tk.registrationNumber}`,
      detail: `${tk.truckType} (${tk.capacityTons}T) · ${tk.currentLocation}`,
      timestamp: tk.createdAt || '2026-12-03T00:00:00Z',
    });
  }

  for (const c of params.cargoListings) {
    items.push({
      id: `act-crg-${c.id}`,
      category: 'cargo_listing',
      title: `Cargo Posted: ${c.pickupLocation} → ${c.deliveryLocation}`,
      detail: `${c.companyName} · ${c.weightTons}T ${c.cargoType}`,
      timestamp: c.createdAt || `${c.pickupDate}T08:00:00Z`,
    });
  }

  for (const b of params.bookings) {
    items.push({
      id: `act-bkg-${b.id}`,
      category: 'booking_request',
      title: `Booking Request (${b.matchScore}% Match): ${b.truckRegistration || b.truckId}`,
      detail: `Status: ${b.status} · ₹${b.offeredPriceInr.toLocaleString('en-IN')}`,
      timestamp: b.createdAt || '2026-12-06T08:00:00Z',
    });
  }

  for (const tr of params.trips) {
    if (tr.status === 'delivered') {
      items.push({
        id: `act-trip-${tr.id}`,
        category: 'completed_trip',
        title: `Trip Completed: ${tr.origin} → ${tr.destination}`,
        detail: `${tr.truckRegistration || tr.truckId} · ${tr.distanceKm} km`,
        timestamp: tr.updatedAt || `${tr.pickupDate}T18:00:00Z`,
      });
    }
  }

  for (const p of params.payments) {
    items.push({
      id: `act-pay-${p.id}`,
      category: 'subscription_purchase',
      title: `Subscription Payment: ${p.planId.toUpperCase()} (₹${p.amountInr})`,
      detail: `Ref ${p.referenceId} · ${p.status}`,
      timestamp: p.createdAt || '2026-12-01T09:00:00Z',
    });
  }

  for (const log of params.auditLogs) {
    items.push({
      id: `act-aud-${log.id}`,
      category: 'admin_audit',
      title: `Admin Action: ${log.action}`,
      detail: log.details,
      timestamp: log.createdAt || '2026-12-06T12:00:00Z',
    });
  }

  return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export function buildAdminAiSummaryPayload(params: {
  kpis: SuperAdminKPIs;
  revenue: RevenueAnalytics;
  stateAnalytics: StateAnalyticsRow[];
  tripsCount: number;
  reportedListingsCount: number;
}) {
  return {
    platformKPIs: params.kpis,
    revenueMetrics: {
      totalSubscriptionRevenueInr: params.revenue.totalSubscriptionRevenueInr,
      mrrInr: params.revenue.mrrInr,
      activeSubscriptions: params.revenue.activeSubscriptions,
      freePlanUsers: params.revenue.freePlanUsers,
      paidPlanUsers: params.revenue.paidPlanUsers,
      cancelledSubscriptions: params.revenue.cancelledSubscriptions,
      failedPayments: params.revenue.failedPayments,
      refundRequests: params.revenue.refundRequests,
      planDistribution: params.revenue.planDistribution,
    },
    stateBreakdown: params.stateAnalytics,
    totalTripsCount: params.tripsCount,
    reportedListingsCount: params.reportedListingsCount,
  };
}

export function buildAdminOfflineAiReply(
  question: string,
  summary: ReturnType<typeof buildAdminAiSummaryPayload>
): string {
  const q = question.toLowerCase();
  const k = summary.platformKPIs;
  const r = summary.revenueMetrics;

  if (q.includes('popular') || q.includes('plan') || q.includes('subscription')) {
    const sorted = [...r.planDistribution].sort((a, b) => b.count - a.count);
    const top = sorted[0];
    return [
      `Subscription Plan Distribution:`,
      `• Most popular tier: ${top ? `${top.planId.toUpperCase()} (${top.count} users)` : 'N/A'}`,
      `• Active Subscriptions: ${r.activeSubscriptions} (Paid: ${r.paidPlanUsers}, Free: ${r.freePlanUsers})`,
      `• Monthly Recurring Revenue (MRR): ₹${r.mrrInr.toLocaleString('en-IN')}`,
    ].join('\n');
  }

  if (q.includes('state') || q.includes('region') || q.includes('highest')) {
    const topState = [...summary.stateBreakdown].sort((a, b) => b.transporters - a.transporters)[0];
    if (!topState) return 'No state-level transporter records exist yet in the database.';
    return [
      `State-Wise Ecosystem Concentration (from database records):`,
      `• Top State by Transporters: ${topState.state} (${topState.transporters} transporters, ${topState.trucks} trucks, ${topState.drivers} drivers)`,
      `• Active States Covered: ${summary.stateBreakdown.length}`,
    ].join('\n');
  }

  if (q.includes('mrr') || q.includes('revenue') || q.includes('recurring')) {
    return [
      `FleetMind Financial Executive Summary:`,
      `• Monthly Recurring Revenue (MRR): ₹${r.mrrInr.toLocaleString('en-IN')}`,
      `• Collected Subscription Revenue: ₹${r.totalSubscriptionRevenueInr.toLocaleString('en-IN')}`,
      `• Total Platform GMV + Sub Revenue: ₹${k.totalPlatformRevenueInr.toLocaleString('en-IN')}`,
      `• Pending Refund Requests: ${r.refundRequests} · Failed Payments: ${r.failedPayments}`,
    ].join('\n');
  }

  if (q.includes('truck') || q.includes('fleet') || q.includes('vehicle')) {
    return [
      `Registered Fleet Overview:`,
      `• Total Registered Trucks: ${k.totalTrucks}`,
      `• Active / Dispatchable Vehicles: ${k.activeVehicles}`,
      `• Ongoing Trips: ${k.activeTrips}`,
    ].join('\n');
  }

  if (q.includes('booking') || q.includes('marketplace')) {
    return [
      `Marketplace Activity Summary:`,
      `• Total Cargo Listings: ${k.marketplaceListings}`,
      `• Confirmed / Completed Bookings: ${k.completedBookings}`,
      `• Flagged Listings Under Review: ${summary.reportedListingsCount}`,
    ].join('\n');
  }

  return [
    `FleetMind Monthly Executive Intelligence Report (Aggregated Platform Data):`,
    `• Users: ${k.totalUsers} total (${k.totalTransporters} transporters, ${k.totalTruckOwners} truck owners, ${k.totalDrivers} drivers, ${k.totalCargoProviders} cargo providers)`,
    `• Operations: ${k.totalTrucks} trucks (${k.activeVehicles} active), ${k.activeTrips} ongoing trips, ${k.completedBookings} confirmed/completed bookings`,
    `• Financials: ₹${r.mrrInr.toLocaleString('en-IN')} MRR · ₹${k.totalPlatformRevenueInr.toLocaleString('en-IN')} total platform revenue`,
    `• Top State: ${summary.stateBreakdown[0]?.state || 'N/A'}`,
  ].join('\n');
}

function extractIsoDay(value?: string): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export function computeGrowthTimeline(params: {
  users: UserProfile[];
  trucks: Truck[];
  trips: Trip[];
  payments: PaymentRecord[];
}): GrowthTimelinePoint[] {
  const buckets = new Map<string, GrowthTimelinePoint>();

  const ensure = (period: string) => {
    let row = buckets.get(period);
    if (!row) {
      row = {
        period,
        registrations: 0,
        trucksAdded: 0,
        tripsCount: 0,
        revenueInr: 0,
      };
      buckets.set(period, row);
    }
    return row;
  };

  for (const u of params.users) {
    const day = extractIsoDay(u.createdAt);
    if (day) ensure(day).registrations += 1;
  }

  for (const tk of params.trucks) {
    const day = extractIsoDay(tk.createdAt);
    if (day) ensure(day).trucksAdded += 1;
  }

  for (const tr of params.trips) {
    const day = extractIsoDay(tr.pickupDate || tr.createdAt);
    if (day) {
      const row = ensure(day);
      row.tripsCount += 1;
      if (tr.status !== 'cancelled') {
        row.revenueInr += Number(tr.revenueInr || 0);
      }
    }
  }

  for (const p of params.payments) {
    const day = extractIsoDay(p.createdAt);
    if (day && p.status === 'sandbox_verified' && p.refundStatus !== 'approved') {
      ensure(day).revenueInr += Number(p.amountInr || 0);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.period.localeCompare(b.period));
}

export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function toCsvLines(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ].join('\n');
}

export function buildAdminExecutiveReportCsv(params: {
  kpis: SuperAdminKPIs;
  revenue: RevenueAnalytics;
  stateAnalytics: StateAnalyticsRow[];
  generatedAt?: string;
}): string {
  const generated = params.generatedAt || new Date().toISOString();
  const k = params.kpis;
  const r = params.revenue;

  const kpiSection = toCsvLines(
    ['Section', 'Metric', 'Value', 'Generated At'],
    [
      ['Platform KPIs', 'Total Registered Users', k.totalUsers, generated],
      ['Platform KPIs', 'Active Users', k.activeUsers, generated],
      ['Platform KPIs', 'Inactive / Suspended Users', k.inactiveUsers, generated],
      ['Platform KPIs', 'Total Transporters', k.totalTransporters, generated],
      ['Platform KPIs', 'Total Truck Owners', k.totalTruckOwners, generated],
      ['Platform KPIs', 'Total Truck Drivers', k.totalDrivers, generated],
      ['Platform KPIs', 'Total Cargo Providers', k.totalCargoProviders, generated],
      ['Platform KPIs', 'Total Registered Trucks', k.totalTrucks, generated],
      ['Platform KPIs', 'Active Vehicles', k.activeVehicles, generated],
      ['Platform KPIs', 'Active Trips', k.activeTrips, generated],
      ['Platform KPIs', 'Marketplace Listings', k.marketplaceListings, generated],
      ['Platform KPIs', 'Completed Bookings', k.completedBookings, generated],
      ['Revenue', 'Total Platform Revenue (INR)', k.totalPlatformRevenueInr, generated],
      ['Revenue', 'Monthly Recurring Revenue MRR (INR)', r.mrrInr, generated],
      ['Revenue', 'Collected Subscription Revenue (INR)', r.totalSubscriptionRevenueInr, generated],
      ['Revenue', 'Active Subscriptions', r.activeSubscriptions, generated],
    ]
  );

  const stateSection =
    params.stateAnalytics.length > 0
      ? '\n\n' +
        toCsvLines(
          ['State', 'Transporters', 'Trucks', 'Drivers', 'Cargo Providers', 'Active Trips'],
          params.stateAnalytics.map((s) => [
            s.state,
            s.transporters,
            s.trucks,
            s.drivers,
            s.cargoProviders,
            s.activeTrips,
          ])
        )
      : '';

  return kpiSection + stateSection;
}

export function buildAdminUsersCsv(users: UserProfile[]): string {
  return toCsvLines(
    [
      'User ID',
      'Full Name',
      'Email',
      'Phone',
      'Company',
      'City',
      'State',
      'Role',
      'Account Status',
      'Verification Status',
      'Subscription Plan',
      'Registered Date',
      'Last Active Date',
    ],
    users.map((u) => [
      u.uid,
      u.displayName,
      u.email,
      u.phone || '',
      u.companyName || '',
      u.city || '',
      u.state || '',
      u.role,
      u.suspended ? 'Suspended' : 'Active',
      u.verificationStatus || (u.verified ? 'verified' : 'pending'),
      u.subscriptionPlan,
      u.createdAt ? u.createdAt.slice(0, 10) : '',
      u.lastActiveAt ? u.lastActiveAt.slice(0, 10) : '',
    ])
  );
}

export function buildAdminRevenueCsv(payments: PaymentRecord[], users: UserProfile[]): string {
  const userMap = new Map(users.map((u) => [u.uid, `${u.displayName} (${u.email})`]));
  return toCsvLines(
    ['Reference ID', 'User ID', 'Customer', 'Plan', 'Amount (INR)', 'Status', 'Refund Status', 'Date'],
    payments.map((p) => [
      p.referenceId,
      p.userId,
      userMap.get(p.userId) || p.userId,
      p.planId,
      p.amountInr,
      p.status,
      p.refundStatus || 'none',
      p.createdAt ? p.createdAt.slice(0, 10) : '',
    ])
  );
}
