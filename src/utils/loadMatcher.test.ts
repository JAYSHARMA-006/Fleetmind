import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLoadMatch, findBestMatchesForFleet } from './loadMatcher';
import type { CargoListing, Trip, Truck } from '../types/fleet';

const jaipurTruck: Truck = {
  id: 't1',
  ownerId: 'u1',
  registrationNumber: 'RJ14GA9021',
  truckType: '32ft MXL Container',
  capacityTons: 18,
  fuelType: 'Diesel',
  currentLocation: 'Jaipur',
  availabilityStatus: 'On Trip',
  insuranceExpiry: '2027-04-15',
  fitnessExpiry: '2027-08-20',
  verified: true,
};

const activeInboundTrip: Trip = {
  id: 'tr1',
  ownerId: 'u1',
  truckId: 't1',
  origin: 'Jaipur',
  destination: 'Delhi',
  revenueInr: 28000,
  distanceKm: 282,
  status: 'in_transit',
  pickupDate: '2026-12-07',
};

const returnDelhiJaipurLoad: CargoListing = {
  id: 'l1',
  providerId: 'p1',
  companyName: 'Apex Auto Components',
  pickupLocation: 'Delhi',
  deliveryLocation: 'Jaipur',
  cargoType: 'Auto Parts',
  weightTons: 15,
  requiredTruckType: '32ft MXL Container',
  pickupDate: '2026-12-08',
  offeredPriceInr: 29500,
  status: 'open',
};

const mismatchedOverweightLoad: CargoListing = {
  id: 'l2',
  providerId: 'p2',
  companyName: 'Heavy Steel Co',
  pickupLocation: 'Chennai',
  deliveryLocation: 'Kolkata',
  cargoType: 'Steel Coils',
  weightTons: 28,
  requiredTruckType: 'Open Body 24T',
  pickupDate: '2026-12-08',
  offeredPriceInr: 54000,
  status: 'open',
};

test('detects high-score return load from Delhi to Jaipur for Jaipur->Delhi truck', () => {
  const result = calculateLoadMatch(jaipurTruck, returnDelhiJaipurLoad, [activeInboundTrip]);
  assert.equal(result.isReturnLoad, true);
  assert.ok(result.score >= 90, `Expected score >= 90, got ${result.score}`);
  assert.ok(result.reasons.some((r) => r.includes('return-load corridor')));
});

test('penalizes overweight cross-region mismatched load', () => {
  const result = calculateLoadMatch(jaipurTruck, mismatchedOverweightLoad, [activeInboundTrip]);
  assert.equal(result.isReturnLoad, false);
  assert.ok(result.score < 40, `Expected score < 40, got ${result.score}`);
  assert.ok(result.reasons.some((r) => r.includes('Under-capacity warning')));
});

test('findBestMatchesForFleet ranks return corridor match above mismatched load', () => {
  const matches = findBestMatchesForFleet(
    [jaipurTruck],
    [mismatchedOverweightLoad, returnDelhiJaipurLoad],
    [activeInboundTrip]
  );
  assert.equal(matches.length, 2);
  assert.equal(matches[0].listing.id, 'l1');
  assert.ok(matches[0].score > matches[1].score);
});
