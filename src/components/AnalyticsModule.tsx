import React, { useState } from 'react';
import { BarChart3, Calendar, CheckCircle2, Gauge, IndianRupee } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import {
  buildMonthlySeries,
  calculateFleetKPIs,
  calculateFuelMetrics,
  calculateVehicleProfitability,
  formatInr,
  groupExpensesByCategory,
  type DateRangePreset,
} from '../utils/analytics';

export const AnalyticsModule: React.FC = () => {
  const { trucks, trips, expenses, fuelRecords } = useFleet();
  const [preset, setPreset] = useState<DateRangePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const kpis = calculateFleetKPIs(trucks, trips, expenses, {
    preset,
    startDate,
    endDate,
  });
  const fuel = calculateFuelMetrics(fuelRecords, trucks);
  const monthly = buildMonthlySeries(trips, expenses, fuelRecords);
  const profitability = calculateVehicleProfitability(trucks, trips, expenses);
  const categories = groupExpensesByCategory(expenses);

  const maxMonthly = Math.max(1000, ...monthly.map((m) => Math.max(m.revenue, m.expenses)));
  const maxCategory = Math.max(1000, ...categories.map((c) => c.totalInr));

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Analytics &amp; Fleet Performance</h2>
          <p className="text-xs text-slate-400">
            Utilization rate, trip completion, corridor yields, and fuel efficiency across date windows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1426] p-1">
            <Calendar className="w-3.5 h-3.5 text-orange-400 ml-2 mr-1" />
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All Time' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  preset === p.id ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#070D1A] px-2.5 py-1.5 text-white"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#070D1A] px-2.5 py-1.5 text-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Revenue</span>
            <IndianRupee className="w-4 h-4 text-orange-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-white">
            {formatInr(kpis.totalRevenue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Expenses</span>
            <IndianRupee className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-white">
            {formatInr(kpis.totalExpenses)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Net Profit</span>
            <BarChart3 className="w-4 h-4 text-emerald-400" />
          </div>
          <p
            className={`mt-2 text-xl font-bold font-mono tabular-nums ${
              kpis.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatInr(kpis.netProfit)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Fleet Utilization</span>
            <Gauge className="w-4 h-4 text-orange-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-white">
            {kpis.fleetUtilizationRate}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Trip Completion</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-xl font-bold font-mono tabular-nums text-white">
            {kpis.tripCompletionRate}%
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-white">Monthly Revenue &amp; Expense Trend</h3>
            <span className="text-xs text-slate-400">Avg Mileage: {fuel.averageMileageKmPerL} km/L</span>
          </div>
          {monthly.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No monthly trip revenue or expense records logged yet.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 items-end h-52">
              {monthly.map((m) => {
                const revH = Math.max(8, Math.round((m.revenue / maxMonthly) * 100));
                const expH = Math.max(8, Math.round((m.expenses / maxMonthly) * 100));
                return (
                  <div key={m.month} className="flex flex-col items-center h-full justify-end">
                    <div className="flex items-end gap-2 h-36">
                      <div style={{ height: `${revH}%` }} className="w-7 rounded-t-md bg-orange-500" />
                      <div style={{ height: `${expH}%` }} className="w-7 rounded-t-md bg-slate-600" />
                    </div>
                    <p className="mt-2 text-xs font-mono text-white">{m.month}</p>
                    <p className="text-[11px] font-mono text-slate-400">
                      {m.fuelLiters}L diesel
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
            Cost Distribution by Category
          </h3>
          {expenses.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400">
              No expenses recorded yet across categories.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {categories.map((c) => {
                const pct = Math.round((c.totalInr / maxCategory) * 100);
                return (
                  <div key={c.category}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300">{c.category}</span>
                      <span className="font-mono text-white">{formatInr(c.totalInr)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        style={{ width: `${Math.max(c.totalInr > 0 ? 4 : 0, pct)}%` }}
                        className="h-full bg-orange-500 rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Truck Performance Comparison */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
        <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
          Truck Performance &amp; Margin Analysis
        </h3>
        {profitability.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-400">
            No vehicles or trip margins recorded yet. Add trucks and trips to compare performance.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Registration</th>
                  <th className="py-2 pr-3 font-medium">Truck Type</th>
                  <th className="py-2 pr-3 text-right font-medium">Trips</th>
                  <th className="py-2 pr-3 text-right font-medium">Revenue</th>
                  <th className="py-2 pr-3 text-right font-medium">Expenses</th>
                  <th className="py-2 pr-3 text-right font-medium">Net Profit</th>
                  <th className="py-2 text-right font-medium">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {profitability.map((row) => (
                  <tr key={row.truckId}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-white">{row.registrationNumber}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{row.truckType}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-300">{row.tripsCount}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-white">{formatInr(row.revenueInr)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-300">{formatInr(row.expensesInr)}</td>
                    <td
                      className={`py-2.5 pr-3 text-right font-mono font-semibold ${
                        row.netProfitInr >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {formatInr(row.netProfitInr)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-orange-400">{row.marginPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
