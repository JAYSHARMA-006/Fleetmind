import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFleetKPIs,
  calculateFuelMetrics,
  calculateVehicleProfitability,
  generateCSVContent,
} from './analytics';
import type { Expense, FuelRecord, Trip, Truck } from '../types/fleet';

const trucks: Truck[] = [
  {
    id: 't1',
    ownerId: 'u1',
    registrationNumber: 'RJ14GA9021',
    truckType: '32ft MXL Container',
    capacityTons: 18,
    fuelType: 'Diesel',
    currentLocation: 'Jaipur',
    availabilityStatus: 'Available',
    insuranceExpiry: '2027-04-01',
    fitnessExpiry: '2027-06-01',
    verified: true,
  },
  {
    id: 't2',
    ownerId: 'u1',
    registrationNumber: 'MH12TR4410',
    truckType: '20ft Closed Container',
    capacityTons: 10,
    fuelType: 'CNG',
    currentLocation: 'Pune',
    availabilityStatus: 'On Trip',
    insuranceExpiry: '2027-03-01',
    fitnessExpiry: '2027-05-01',
    verified: true,
  },
];

const trips: Trip[] = [
  {
    id: 'tr1',
    ownerId: 'u1',
    truckId: 't1',
    origin: 'Jaipur',
    destination: 'Delhi',
    revenueInr: 32000,
    distanceKm: 280,
    status: 'delivered',
    pickupDate: '2026-12-05',
  },
  {
    id: 'tr2',
    ownerId: 'u1',
    truckId: 't2',
    origin: 'Pune',
    destination: 'Mumbai',
    revenueInr: 18000,
    distanceKm: 150,
    status: 'in_transit',
    pickupDate: '2026-12-07',
  },
];

const expenses: Expense[] = [
  {
    id: 'e1',
    ownerId: 'u1',
    truckId: 't1',
    category: 'Diesel',
    amountInr: 12000,
    date: '2026-12-05',
  },
  {
    id: 'e2',
    ownerId: 'u1',
    truckId: 't2',
    category: 'Toll',
    amountInr: 2500,
    date: '2026-12-07',
  },
];

const fuelRecords: FuelRecord[] = [
  {
    id: 'f1',
    ownerId: 'u1',
    truckId: 't1',
    truckRegistration: 'RJ14GA9021',
    liters: 100,
    costInr: 9500,
    odometerKm: 54000,
    distanceKm: 400,
    date: '2026-12-05',
  },
];

test('calculates accurate fleet KPIs and net profit', () => {
  const kpis = calculateFleetKPIs(trucks, trips, expenses, { preset: 'all' });
  assert.equal(kpis.totalTrucks, 2);
  assert.equal(kpis.availableTrucks, 1);
  assert.equal(kpis.ongoingTrips, 1);
  assert.equal(kpis.completedTrips, 1);
  assert.equal(kpis.totalRevenue, 50000);
  assert.equal(kpis.totalExpenses, 14500);
  assert.equal(kpis.netProfit, 35500);
  assert.equal(kpis.tripCompletionRate, 50);
  assert.equal(kpis.fleetUtilizationRate, 50);
});

test('calculates fuel mileage and cost per km', () => {
  const fuel = calculateFuelMetrics(fuelRecords, trucks);
  assert.equal(fuel.totalFuelExpense, 9500);
  assert.equal(fuel.averageMileageKmPerL, 4);
  assert.equal(fuel.fuelCostPerKm, 23.75);
});

test('ranks vehicle profitability correctly', () => {
  const prof = calculateVehicleProfitability(trucks, trips, expenses);
  assert.equal(prof[0].registrationNumber, 'RJ14GA9021');
  assert.equal(prof[0].netProfitInr, 20000);
  assert.equal(prof[1].netProfitInr, 15500);
});

test('escapes CSV values properly', () => {
  const csv = generateCSVContent(['Truck', 'Note'], [['RJ14GA9021', 'Jaipur, Delhi "NH48"']]);
  assert.equal(csv, 'Truck,Note\nRJ14GA9021,"Jaipur, Delhi ""NH48"""');
});
