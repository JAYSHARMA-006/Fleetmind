import type { Expense, FuelRecord, Trip, Truck } from '../types/fleet';
import {
  calculateFleetKPIs,
  calculateFuelMetrics,
  calculateVehicleProfitability,
  formatInr,
} from './analytics';

export function buildDemoAssistantReply(
  question: string,
  trucks: Truck[],
  trips: Trip[],
  expenses: Expense[],
  fuelRecords: FuelRecord[]
): string {
  const q = question.toLowerCase();
  const kpis = calculateFleetKPIs(trucks, trips, expenses, { preset: 'all' });
  const fuel = calculateFuelMetrics(fuelRecords, trucks);
  const prof = calculateVehicleProfitability(trucks, trips, expenses);

  if (q.includes('profit') && (q.includes('truck') || q.includes('vehicle') || q.includes('highest'))) {
    const top = prof[0];
    if (!top) return 'No trucks or trips are recorded yet. Add a truck and trip to compute vehicle profitability.';
    return [
      `Top performing truck by net profit is **${top.registrationNumber}** (${top.truckType}):`,
      `• Revenue: ${formatInr(top.revenueInr)} across ${top.tripsCount} trip(s)`,
      `• Expenses: ${formatInr(top.expensesInr)}`,
      `• Net Profit: ${formatInr(top.netProfitInr)} (${top.marginPercent}% margin)`,
    ].join('\n');
  }

  if (q.includes('fuel') || q.includes('diesel') || q.includes('mileage')) {
    return [
      `Fuel Intelligence Summary:`,
      `• Total Fuel Spend: ${formatInr(fuel.totalFuelExpense)} across ${fuel.totalLiters.toLocaleString('en-IN')} L`,
      `• Fleet Average Mileage: ${fuel.averageMileageKmPerL} km/L`,
      `• Cost Per KM: ₹${fuel.fuelCostPerKm}/km`,
    ].join('\n');
  }

  if (q.includes('maintenance') || q.includes('repair') || q.includes('service')) {
    const maint = trucks.filter((t) => t.availabilityStatus === 'Maintenance');
    if (maint.length === 0) {
      return 'All vehicles are currently clear of active Maintenance status. Check insurance and fitness dates in My Fleet for upcoming renewals.';
    }
    return `Vehicles flagged for maintenance:\n${maint
      .map((t) => `• ${t.registrationNumber} (${t.truckType}) — currently at ${t.currentLocation}`)
      .join('\n')}`;
  }

  if (q.includes('available') || q.includes('ready') || q.includes('idle')) {
    const avail = trucks.filter((t) => t.availabilityStatus === 'Available');
    if (avail.length === 0) {
      return 'No trucks are currently marked Available — all active units are either On Trip or in Maintenance.';
    }
    return `Available trucks ready for dispatch (${avail.length}):\n${avail
      .map((t) => `• ${t.registrationNumber} (${t.truckType}, ${t.capacityTons}T) at ${t.currentLocation}`)
      .join('\n')}`;
  }

  if (q.includes('route') || q.includes('corridor')) {
    const routeRev: Record<string, number> = {};
    for (const tr of trips) {
      if (tr.status === 'cancelled') continue;
      const key = `${tr.origin} → ${tr.destination}`;
      routeRev[key] = (routeRev[key] || 0) + tr.revenueInr;
    }
    const sorted = Object.entries(routeRev).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return 'No completed or active trips logged yet to rank corridors.';
    return `Most profitable active & historical corridors:\n${sorted
      .slice(0, 4)
      .map(([route, rev]) => `• ${route}: ${formatInr(rev)}`)
      .join('\n')}`;
  }

  if (q.includes('expense') || q.includes('spend') || q.includes('cost')) {
    return [
      `Operational Financial Snapshot:`,
      `• Total Revenue: ${formatInr(kpis.totalRevenue)}`,
      `• Total Expenses: ${formatInr(kpis.totalExpenses)}`,
      `• Net Profit: ${formatInr(kpis.netProfit)}`,
      `• Trip Completion Rate: ${kpis.tripCompletionRate}%`,
    ].join('\n');
  }

  return [
    `FleetMind Workspace Summary (Demo Mode):`,
    `• Fleet: ${kpis.totalTrucks} trucks (${kpis.availableTrucks} available, ${kpis.ongoingTrips} ongoing trips)`,
    `• Revenue: ${formatInr(kpis.totalRevenue)} | Expenses: ${formatInr(kpis.totalExpenses)} | Net: ${formatInr(kpis.netProfit)}`,
    `• Fuel Cost/km: ₹${fuel.fuelCostPerKm}/km (${fuel.averageMileageKmPerL} km/L avg)`,
  ].join('\n');
}
