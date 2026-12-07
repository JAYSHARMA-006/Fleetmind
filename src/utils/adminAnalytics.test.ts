import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminAiSummaryPayload,
  buildAdminExecutiveReportCsv,
  buildAdminRevenueCsv,
  buildAdminUsersCsv,
  computeGrowthTimeline,
  computeIndiaStateAnalytics,
  computeRevenueAnalytics,
  computeSuperAdminKPIs,
  resolveIndianState,
  sanitizeCsvCell,
} from './adminAnalytics.ts';
import type {
  Booking,
  CargoListing,
  Driver,
  PaymentRecord,
  SubscriptionState,
  TransporterDirectoryEntry,
  Trip,
  Truck,
  UserProfile,
} from '../types/fleet.ts';

const sampleUsers: UserProfile[] = [
  {
    uid: 'u1',
    email: 'a@test.in',
    displayName: 'Transporter One',
    city: 'Jaipur',
    role: 'transporter',
    verified: true,
    suspended: false,
    subscriptionPlan: 'growth',
    createdAt: '2026-12-05T10:00:00Z',
  },
  {
    uid: 'u2',
    email: 'b@test.in',
    displayName: 'Owner Two',
    city: 'Pune',
    role: 'truck_owner',
    verified: true,
    suspended: false,
    subscriptionPlan: 'free',
    createdAt: '2026-12-06T10:00:00Z',
  },
  {
    uid: 'u3',
    email: 'c@test.in',
    displayName: 'Cargo Three',
    city: 'Gurugram',
    role: 'cargo_provider',
    verified: true,
    suspended: false,
    subscriptionPlan: 'business',
    createdAt: '2026-12-07T08:00:00Z',
  },
];

const sampleTransporters: TransporterDirectoryEntry[] = [
  {
    id: 'trp-1',
    ownerId: 'u1',
    companyName: 'Jaipur Freight',
    city: 'Jaipur',
    fleetSize: 10,
    verified: true,
  },
];

const sampleTrucks: Truck[] = [
  {
    id: 'tk-1',
    ownerId: 'u1',
    registrationNumber: 'RJ14AA1111',
    truckType: '32ft MXL Container',
    capacityTons: 18,
    fuelType: 'Diesel',
    currentLocation: 'Jaipur',
    availabilityStatus: 'On Trip',
    insuranceExpiry: '2027-01-01',
    fitnessExpiry: '2027-01-01',
    verified: true,
  },
];

const sampleDrivers: Driver[] = [
  {
    id: 'dr-1',
    ownerId: 'u1',
    name: 'Driver A',
    phone: '+91 9999999999',
    licenseNumber: 'RJ14-12345',
    licenseExpiry: '2028-01-01',
    availabilityStatus: 'On Duty',
    totalTrips: 12,
  },
];

const sampleListings: CargoListing[] = [
  {
    id: 'crg-1',
    providerId: 'u3',
    companyName: 'Auto Co',
    pickupLocation: 'Jaipur',
    deliveryLocation: 'Delhi',
    cargoType: 'Parts',
    weightTons: 14,
    requiredTruckType: '32ft MXL Container',
    pickupDate: '2026-12-07',
    offeredPriceInr: 25000,
    status: 'open',
  },
];

const sampleBookings: Booking[] = [
  {
    id: 'bk-1',
    listingId: 'crg-1',
    providerId: 'u3',
    truckOwnerId: 'u1',
    truckId: 'tk-1',
    matchScore: 92,
    offeredPriceInr: 25000,
    status: 'completed',
  },
];

const sampleTrips: Trip[] = [
  {
    id: 'tr-1',
    ownerId: 'u1',
    truckId: 'tk-1',
    origin: 'Jaipur',
    destination: 'Delhi',
    revenueInr: 30000,
    distanceKm: 280,
    status: 'in_transit',
    pickupDate: '2026-12-07',
  },
];

const sampleSubs: SubscriptionState[] = [
  { userId: 'u1', planId: 'growth', status: 'active', billingCycle: 'monthly', amountInr: 999 },
  { userId: 'u3', planId: 'business', status: 'active', billingCycle: 'monthly', amountInr: 2499 },
];

const samplePayments: PaymentRecord[] = [
  {
    id: 'p1',
    userId: 'u1',
    planId: 'growth',
    amountInr: 999,
    mode: 'sandbox',
    status: 'sandbox_verified',
    referenceId: 'SBX-1',
  },
  {
    id: 'p2',
    userId: 'u3',
    planId: 'business',
    amountInr: 2499,
    mode: 'sandbox',
    status: 'sandbox_verified',
    refundStatus: 'requested',
    referenceId: 'SBX-2',
  },
];

test('computes all 12 Super Admin KPIs accurately', () => {
  const kpis = computeSuperAdminKPIs({
    users: sampleUsers,
    transporters: sampleTransporters,
    trucks: sampleTrucks,
    drivers: sampleDrivers,
    cargoListings: sampleListings,
    bookings: sampleBookings,
    trips: sampleTrips,
    payments: samplePayments,
    subscriptions: sampleSubs,
  });

  assert.equal(kpis.totalUsers, 3);
  assert.equal(kpis.totalTransporters, 1);
  assert.equal(kpis.totalTruckOwners, 1);
  assert.equal(kpis.totalDrivers, 1);
  assert.equal(kpis.totalCargoProviders, 1);
  assert.equal(kpis.totalTrucks, 1);
  assert.equal(kpis.activeVehicles, 1);
  assert.equal(kpis.activeTrips, 1);
  assert.equal(kpis.completedBookings, 1);
  assert.equal(kpis.monthlySubscriptionRevenueInr, 3498);
  assert.equal(kpis.totalPlatformRevenueInr, 33498);
});

test('computes India state analytics strictly from actual records without fabricated counts', () => {
  assert.equal(resolveIndianState(undefined, 'Jaipur'), 'Rajasthan');
  const states = computeIndiaStateAnalytics({
    users: sampleUsers,
    transporters: sampleTransporters,
    trucks: sampleTrucks,
    drivers: sampleDrivers,
    trips: sampleTrips,
  });
  const rajasthan = states.find((s) => s.state === 'Rajasthan');
  assert.ok(rajasthan);
  assert.equal(rajasthan.transporters, 1);
  assert.equal(rajasthan.trucks, 1);
  assert.equal(rajasthan.drivers, 1);
  assert.equal(rajasthan.activeTrips, 1);
});

test('computes revenue analytics and strips PII from AI intelligence summary payload', () => {
  const rev = computeRevenueAnalytics(sampleSubs, samplePayments, sampleUsers);
  assert.equal(rev.mrrInr, 3498);
  assert.equal(rev.freePlanUsers, 1);
  assert.equal(rev.paidPlanUsers, 2);
  assert.equal(rev.refundRequests, 1);

  const kpis = computeSuperAdminKPIs({
    users: sampleUsers,
    transporters: sampleTransporters,
    trucks: sampleTrucks,
    drivers: sampleDrivers,
    cargoListings: sampleListings,
    bookings: sampleBookings,
    trips: sampleTrips,
    payments: samplePayments,
    subscriptions: sampleSubs,
  });
  const summary = buildAdminAiSummaryPayload({
    kpis,
    revenue: rev,
    stateAnalytics: [],
    tripsCount: 1,
    reportedListingsCount: 0,
  });
  const serialized = JSON.stringify(summary);
  assert.equal(serialized.includes('a@test.in'), false);
  assert.equal(serialized.includes('+91 9999999999'), false);
});

test('tracks active vs inactive users and builds chronological platform growth timeline', () => {
  const mixedUsers: UserProfile[] = [
    ...sampleUsers,
    {
      uid: 'u4',
      email: 'suspended@test.in',
      displayName: 'Suspended Operator',
      city: 'Delhi',
      role: 'transporter',
      verified: false,
      suspended: true,
      subscriptionPlan: 'free',
      createdAt: '2026-12-07T09:00:00Z',
    },
  ];
  const kpis = computeSuperAdminKPIs({
    users: mixedUsers,
    transporters: sampleTransporters,
    trucks: sampleTrucks,
    drivers: sampleDrivers,
    cargoListings: sampleListings,
    bookings: sampleBookings,
    trips: sampleTrips,
    payments: samplePayments,
    subscriptions: sampleSubs,
  });
  assert.equal(kpis.activeUsers, 3);
  assert.equal(kpis.inactiveUsers, 1);

  const timeline = computeGrowthTimeline({
    users: mixedUsers,
    trucks: [{ ...sampleTrucks[0], createdAt: '2026-12-06T08:00:00Z' }],
    trips: sampleTrips,
    payments: [{ ...samplePayments[0], createdAt: '2026-12-07T08:00:00Z' }],
  });
  assert.deepEqual(
    timeline.map((p) => p.period),
    ['2026-12-05', '2026-12-06', '2026-12-07']
  );
  assert.equal(timeline[0].registrations, 1);
  assert.equal(timeline[1].trucksAdded, 1);
  assert.equal(timeline[2].registrations, 2);
  assert.equal(timeline[2].tripsCount, 1);
  assert.equal(timeline[2].revenueInr, 30999);
});

test('neutralizes spreadsheet formula injection in permitted CSV exports', () => {
  assert.equal(sanitizeCsvCell('=CMD|calc!A0'), "'=CMD|calc!A0");
  assert.equal(sanitizeCsvCell('+1+1'), "'+1+1");
  assert.equal(sanitizeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(sanitizeCsvCell('Jaipur, Rajasthan'), '"Jaipur, Rajasthan"');

  const usersCsv = buildAdminUsersCsv([
    {
      ...sampleUsers[0],
      companyName: '=HYPERLINK("https://evil.example","Click")',
    },
  ]);
  assert.ok(usersCsv.includes(`"'=HYPERLINK("`));

  const kpis = computeSuperAdminKPIs({
    users: sampleUsers,
    transporters: sampleTransporters,
    trucks: sampleTrucks,
    drivers: sampleDrivers,
    cargoListings: sampleListings,
    bookings: sampleBookings,
    trips: sampleTrips,
    payments: samplePayments,
    subscriptions: sampleSubs,
  });
  const rev = computeRevenueAnalytics(sampleSubs, samplePayments, sampleUsers);
  const execCsv = buildAdminExecutiveReportCsv({
    kpis,
    revenue: rev,
    stateAnalytics: [],
    generatedAt: '2026-12-07T12:00:00Z',
  });
  assert.ok(execCsv.includes('Total Registered Users,3'));

  const revCsv = buildAdminRevenueCsv(samplePayments, sampleUsers);
  assert.ok(revCsv.includes('SBX-1'));
});

test('returns zeroed KPIs and empty breakdowns when database has no operational records', () => {
  const emptyKpis = computeSuperAdminKPIs({
    users: [],
    transporters: [],
    trucks: [],
    drivers: [],
    cargoListings: [],
    bookings: [],
    trips: [],
    payments: [],
    subscriptions: [],
  });

  assert.equal(emptyKpis.totalUsers, 0);
  assert.equal(emptyKpis.totalTransporters, 0);
  assert.equal(emptyKpis.totalTruckOwners, 0);
  assert.equal(emptyKpis.totalDrivers, 0);
  assert.equal(emptyKpis.totalCargoProviders, 0);
  assert.equal(emptyKpis.totalTrucks, 0);
  assert.equal(emptyKpis.activeVehicles, 0);
  assert.equal(emptyKpis.activeTrips, 0);
  assert.equal(emptyKpis.marketplaceListings, 0);
  assert.equal(emptyKpis.completedBookings, 0);
  assert.equal(emptyKpis.totalPlatformRevenueInr, 0);
  assert.equal(emptyKpis.monthlySubscriptionRevenueInr, 0);

  const emptyRev = computeRevenueAnalytics([], [], []);
  assert.equal(emptyRev.mrrInr, 0);
  assert.equal(emptyRev.totalSubscriptionRevenueInr, 0);
  assert.equal(emptyRev.paidPlanUsers, 0);

  const emptyTimeline = computeGrowthTimeline({
    users: [],
    trucks: [],
    trips: [],
    payments: [],
  });
  assert.deepEqual(emptyTimeline, []);

  const emptyStates = computeIndiaStateAnalytics({
    users: [],
    transporters: [],
    trucks: [],
    drivers: [],
    trips: [],
  });
  assert.deepEqual(emptyStates, []);

  const emptyExecCsv = buildAdminExecutiveReportCsv({
    kpis: emptyKpis,
    revenue: emptyRev,
    stateAnalytics: emptyStates,
    generatedAt: '2026-12-07T12:00:00Z',
  });
  assert.ok(emptyExecCsv.includes('Total Registered Users,0'));
});
