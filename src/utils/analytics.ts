import type { Expense, ExpenseCategory, FuelRecord, Trip, Truck } from '../types/fleet';

export type DateRangePreset = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom';

export interface DateFilterOptions {
  preset: DateRangePreset;
  startDate?: string;
  endDate?: string;
  referenceDate?: Date;
}

export interface FleetKPIs {
  totalTrucks: number;
  activeTrucks: number;
  availableTrucks: number;
  maintenanceTrucks: number;
  ongoingTrips: number;
  completedTrips: number;
  tripCompletionRate: number;
  fleetUtilizationRate: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
}

export interface FuelMetrics {
  totalFuelExpense: number;
  totalLiters: number;
  totalDistanceKm: number;
  averageMileageKmPerL: number;
  fuelCostPerKm: number;
  byVehicle: {
    truckId: string;
    registrationNumber: string;
    liters: number;
    costInr: number;
    distanceKm: number;
    mileageKmPerL: number;
    costPerKm: number;
  }[];
}

export interface VehicleProfitability {
  truckId: string;
  registrationNumber: string;
  truckType: string;
  revenueInr: number;
  expensesInr: number;
  netProfitInr: number;
  tripsCount: number;
  marginPercent: number;
}

export function isDateInRange(dateStr: string, options: DateFilterOptions): boolean {
  if (!dateStr || options.preset === 'all') return true;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return true;

  const ref = options.referenceDate ? new Date(options.referenceDate) : new Date();
  const refDayStart = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const itemDay = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());

  if (options.preset === 'today') {
    return itemDay.getTime() === refDayStart.getTime();
  }
  if (options.preset === 'week') {
    const weekAgo = new Date(refDayStart);
    weekAgo.setDate(weekAgo.getDate() - 7);
    return itemDay >= weekAgo && itemDay <= refDayStart;
  }
  if (options.preset === 'month') {
    return parsed.getFullYear() === ref.getFullYear() && parsed.getMonth() === ref.getMonth();
  }
  if (options.preset === 'year') {
    return parsed.getFullYear() === ref.getFullYear();
  }
  if (options.preset === 'custom') {
    const startOk = !options.startDate || dateStr >= options.startDate;
    const endOk = !options.endDate || dateStr <= options.endDate;
    return startOk && endOk;
  }
  return true;
}

export function calculateFleetKPIs(
  trucks: Truck[],
  trips: Trip[],
  expenses: Expense[],
  dateOptions: DateFilterOptions = { preset: 'all' }
): FleetKPIs {
  const filteredTrips = trips.filter((t) => isDateInRange(t.pickupDate, dateOptions));
  const filteredExpenses = expenses.filter((e) => isDateInRange(e.date, dateOptions));

  const totalTrucks = trucks.length;
  const activeTrucks = trucks.filter((t) => t.availabilityStatus === 'On Trip' || t.availabilityStatus === 'Available').length;
  const availableTrucks = trucks.filter((t) => t.availabilityStatus === 'Available').length;
  const maintenanceTrucks = trucks.filter((t) => t.availabilityStatus === 'Maintenance').length;

  const ongoingTrips = filteredTrips.filter((t) => t.status === 'scheduled' || t.status === 'picked_up' || t.status === 'in_transit').length;
  const completedTrips = filteredTrips.filter((t) => t.status === 'delivered').length;
  const nonCancelledTrips = filteredTrips.filter((t) => t.status !== 'cancelled').length;

  const tripCompletionRate = nonCancelledTrips > 0 ? Math.round((completedTrips / nonCancelledTrips) * 100) : 0;
  const fleetUtilizationRate =
    totalTrucks > 0
      ? Math.round((trucks.filter((t) => t.availabilityStatus === 'On Trip').length / totalTrucks) * 100)
      : 0;

  const totalRevenue = filteredTrips
    .filter((t) => t.status !== 'cancelled')
    .reduce((sum, t) => sum + Number(t.revenueInr || 0), 0);

  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + Number(e.amountInr || 0), 0);
  const netProfit = totalRevenue - totalExpenses;

  return {
    totalTrucks,
    activeTrucks,
    availableTrucks,
    maintenanceTrucks,
    ongoingTrips,
    completedTrips,
    tripCompletionRate,
    fleetUtilizationRate,
    totalRevenue,
    totalExpenses,
    netProfit,
  };
}

export function calculateFuelMetrics(fuelRecords: FuelRecord[], trucks: Truck[]): FuelMetrics {
  const totalFuelExpense = fuelRecords.reduce((sum, r) => sum + Number(r.costInr || 0), 0);
  const totalLiters = fuelRecords.reduce((sum, r) => sum + Number(r.liters || 0), 0);
  const totalDistanceKm = fuelRecords.reduce((sum, r) => sum + Number(r.distanceKm || 0), 0);

  const averageMileageKmPerL = totalLiters > 0 ? Number((totalDistanceKm / totalLiters).toFixed(2)) : 0;
  const fuelCostPerKm = totalDistanceKm > 0 ? Number((totalFuelExpense / totalDistanceKm).toFixed(2)) : 0;

  const byTruckMap: Record<
    string,
    { truckId: string; registrationNumber: string; liters: number; costInr: number; distanceKm: number }
  > = {};

  for (const record of fuelRecords) {
    const truck = trucks.find((t) => t.id === record.truckId);
    const reg = record.truckRegistration || truck?.registrationNumber || record.truckId;
    if (!byTruckMap[record.truckId]) {
      byTruckMap[record.truckId] = {
        truckId: record.truckId,
        registrationNumber: reg,
        liters: 0,
        costInr: 0,
        distanceKm: 0,
      };
    }
    byTruckMap[record.truckId].liters += Number(record.liters || 0);
    byTruckMap[record.truckId].costInr += Number(record.costInr || 0);
    byTruckMap[record.truckId].distanceKm += Number(record.distanceKm || 0);
  }

  const byVehicle = Object.values(byTruckMap)
    .map((v) => ({
      ...v,
      mileageKmPerL: v.liters > 0 ? Number((v.distanceKm / v.liters).toFixed(2)) : 0,
      costPerKm: v.distanceKm > 0 ? Number((v.costInr / v.distanceKm).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.costInr - a.costInr);

  return {
    totalFuelExpense,
    totalLiters,
    totalDistanceKm,
    averageMileageKmPerL,
    fuelCostPerKm,
    byVehicle,
  };
}

export function calculateVehicleProfitability(
  trucks: Truck[],
  trips: Trip[],
  expenses: Expense[]
): VehicleProfitability[] {
  return trucks
    .map((truck) => {
      const truckTrips = trips.filter((t) => t.truckId === truck.id && t.status !== 'cancelled');
      const truckExpenses = expenses.filter((e) => e.truckId === truck.id);
      const revenueInr = truckTrips.reduce((sum, t) => sum + Number(t.revenueInr || 0), 0);
      const expensesInr = truckExpenses.reduce((sum, e) => sum + Number(e.amountInr || 0), 0);
      const netProfitInr = revenueInr - expensesInr;
      const marginPercent = revenueInr > 0 ? Math.round((netProfitInr / revenueInr) * 100) : 0;

      return {
        truckId: truck.id,
        registrationNumber: truck.registrationNumber,
        truckType: truck.truckType,
        revenueInr,
        expensesInr,
        netProfitInr,
        tripsCount: truckTrips.length,
        marginPercent,
      };
    })
    .sort((a, b) => b.netProfitInr - a.netProfitInr);
}

export function groupExpensesByCategory(expenses: Expense[]): { category: ExpenseCategory; totalInr: number }[] {
  const categories: ExpenseCategory[] = [
    'Diesel',
    'Toll',
    'Maintenance',
    'Driver Salary',
    'Insurance',
    'Repairs',
    'Other',
  ];
  const sums: Record<ExpenseCategory, number> = {
    Diesel: 0,
    Toll: 0,
    Maintenance: 0,
    'Driver Salary': 0,
    Insurance: 0,
    Repairs: 0,
    Other: 0,
  };
  for (const exp of expenses) {
    if (exp.category in sums) {
      sums[exp.category] += Number(exp.amountInr || 0);
    } else {
      sums.Other += Number(exp.amountInr || 0);
    }
  }
  return categories.map((category) => ({ category, totalInr: sums[category] }));
}

export function buildMonthlySeries(
  trips: Trip[],
  expenses: Expense[],
  fuelRecords: FuelRecord[]
): { month: string; revenue: number; expenses: number; fuelLiters: number }[] {
  const buckets: Record<string, { month: string; revenue: number; expenses: number; fuelLiters: number }> = {};

  const ensureBucket = (dateStr: string) => {
    const key = dateStr && dateStr.length >= 7 ? dateStr.slice(0, 7) : '2026-12';
    if (!buckets[key]) {
      buckets[key] = { month: key, revenue: 0, expenses: 0, fuelLiters: 0 };
    }
    return buckets[key];
  };

  for (const t of trips) {
    if (t.status === 'cancelled') continue;
    ensureBucket(t.pickupDate).revenue += Number(t.revenueInr || 0);
  }
  for (const e of expenses) {
    ensureBucket(e.date).expenses += Number(e.amountInr || 0);
  }
  for (const f of fuelRecords) {
    ensureBucket(f.date).fuelLiters += Number(f.liters || 0);
  }

  return Object.values(buckets).sort((a, b) => a.month.localeCompare(b.month));
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateCSVContent(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  return [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
}
