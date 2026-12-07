import React, { useEffect, useState } from 'react';
import { Download, Fuel, Plus, Trash2, TrendingUp, Wallet, X } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { ExpenseCategory } from '../types/fleet';
import {
  calculateFleetKPIs,
  calculateFuelMetrics,
  calculateVehicleProfitability,
  formatInr,
  generateCSVContent,
  groupExpensesByCategory,
} from '../utils/analytics';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Diesel',
  'Toll',
  'Maintenance',
  'Driver Salary',
  'Insurance',
  'Repairs',
  'Other',
];

function triggerCsvDownload(filename: string, csvText: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface ExpensesFuelModuleProps {
  initialTab?: 'expenses' | 'fuel';
}

export const ExpensesFuelModule: React.FC<ExpensesFuelModuleProps> = ({ initialTab = 'expenses' }) => {
  const { trucks, trips, expenses, fuelRecords, addExpense, deleteExpense, addFuelRecord } = useFleet();
  const [activeTab, setActiveTab] = useState<'expenses' | 'fuel'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showFuelModal, setShowFuelModal] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [expenseForm, setExpenseForm] = useState({
    truckId: trucks[0]?.id || '',
    category: 'Diesel' as ExpenseCategory,
    amountInr: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const [fuelForm, setFuelForm] = useState({
    truckId: trucks[0]?.id || '',
    liters: '',
    costInr: '',
    odometerKm: '',
    distanceKm: '',
    station: 'HPCL Highway Plaza',
    date: new Date().toISOString().slice(0, 10),
  });

  const kpis = calculateFleetKPIs(trucks, trips, expenses, { preset: 'all' });
  const fuelMetrics = calculateFuelMetrics(fuelRecords, trucks);
  const profitability = calculateVehicleProfitability(trucks, trips, expenses);
  const categoryBreakdown = groupExpensesByCategory(expenses);

  const filteredExpenses =
    categoryFilter === 'all' ? expenses : expenses.filter((e) => e.category === categoryFilter);

  const maxCategorySpend = Math.max(1000, ...categoryBreakdown.map((c) => c.totalInr));
  const maxFuelCostVehicle = Math.max(1000, ...fuelMetrics.byVehicle.map((v) => v.costInr));

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTruckId = expenseForm.truckId || trucks[0]?.id || '';
    if (!resolvedTruckId) return;
    const truck = trucks.find((t) => t.id === resolvedTruckId);
    await addExpense({
      truckId: resolvedTruckId,
      truckRegistration: truck?.registrationNumber || resolvedTruckId,
      category: expenseForm.category,
      amountInr: Number(expenseForm.amountInr) || 0,
      date: expenseForm.date,
      notes: expenseForm.notes.trim(),
    });
    setExpenseForm((s) => ({ ...s, amountInr: '', notes: '' }));
    setShowExpenseModal(false);
  };

  const handleAddFuel = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTruckId = fuelForm.truckId || trucks[0]?.id || '';
    if (!resolvedTruckId) return;
    const truck = trucks.find((t) => t.id === resolvedTruckId);
    await addFuelRecord({
      truckId: resolvedTruckId,
      truckRegistration: truck?.registrationNumber || resolvedTruckId,
      liters: Number(fuelForm.liters) || 0,
      costInr: Number(fuelForm.costInr) || 0,
      odometerKm: Number(fuelForm.odometerKm) || 0,
      distanceKm: Number(fuelForm.distanceKm) || 0,
      station: fuelForm.station.trim(),
      date: fuelForm.date,
    });
    setFuelForm((s) => ({ ...s, liters: '', costInr: '', odometerKm: '', distanceKm: '' }));
    setShowFuelModal(false);
  };

  const exportExpensesCsv = () => {
    const csv = generateCSVContent(
      ['Date', 'Truck', 'Category', 'Amount (INR)', 'Notes'],
      filteredExpenses.map((e) => [
        e.date,
        e.truckRegistration || e.truckId,
        e.category,
        e.amountInr,
        e.notes || '',
      ])
    );
    triggerCsvDownload(`fleetmind-expenses-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  const exportFuelCsv = () => {
    const csv = generateCSVContent(
      ['Date', 'Truck', 'Station', 'Liters', 'Cost (INR)', 'Distance (km)', 'Odometer (km)'],
      fuelRecords.map((r) => [
        r.date,
        r.truckRegistration || r.truckId,
        r.station || '',
        r.liters,
        r.costInr,
        r.distanceKm,
        r.odometerKm,
      ])
    );
    triggerCsvDownload(`fleetmind-fuel-intelligence-${new Date().toISOString().slice(0, 10)}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {activeTab === 'expenses' ? 'Smart Expense Manager' : 'Fuel Intelligence'}
          </h2>
          <p className="text-xs text-slate-400">
            Track fleet diesel spend, toll charges, driver salaries, mileage (km/L), and per-vehicle net profit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1426] p-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('expenses')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'expenses' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Expense Ledger
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('fuel')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTab === 'fuel' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Fuel Intelligence
            </button>
          </div>

          {activeTab === 'expenses' ? (
            <>
              <button
                type="button"
                onClick={exportExpensesCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1426] hover:border-slate-500 px-3 py-2 text-xs font-medium text-slate-200"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => setShowExpenseModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="w-4 h-4" />
                Add Expense
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={exportFuelCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1426] hover:border-slate-500 px-3 py-2 text-xs font-medium text-slate-200"
              >
                <Download className="w-3.5 h-3.5" />
                Fuel Report CSV
              </button>
              <button
                type="button"
                onClick={() => setShowFuelModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="w-4 h-4" />
                Log Fuel Fill
              </button>
            </>
          )}
        </div>
      </div>

      {activeTab === 'expenses' ? (
        <>
          {/* Financial KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Revenue</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                {formatInr(kpis.totalRevenue)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Logged Expenses</span>
                <Wallet className="w-4 h-4 text-orange-400" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                {formatInr(kpis.totalExpenses)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Net Fleet Profit</span>
                <TrendingUp className="w-4 h-4 text-orange-400" />
              </div>
              <p
                className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
                  kpis.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {formatInr(kpis.netProfit)}
              </p>
            </div>
          </div>

          {/* Category Breakdown & Vehicle Profitability */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
              <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
                Expense Breakdown (7 Categories)
              </h3>
              <div className="mt-4 space-y-3">
                {categoryBreakdown.map((item) => {
                  const pct = Math.round((item.totalInr / maxCategorySpend) * 100);
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-300">{item.category}</span>
                        <span className="font-mono tabular-nums text-white font-medium">
                          {formatInr(item.totalInr)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          style={{ width: `${Math.max(item.totalInr > 0 ? 4 : 0, pct)}%` }}
                          className="h-full bg-orange-500 rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
              <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
                Vehicle-wise Profitability
              </h3>
              {profitability.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No trucks or trip revenues recorded yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3 font-medium">Truck</th>
                        <th className="py-2 pr-3 font-medium text-right">Trips</th>
                        <th className="py-2 pr-3 font-medium text-right">Revenue</th>
                        <th className="py-2 pr-3 font-medium text-right">Expenses</th>
                        <th className="py-2 text-right font-medium">Net Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {profitability.map((v) => (
                        <tr key={v.truckId}>
                          <td className="py-2.5 pr-3">
                            <span className="font-mono font-semibold text-white block">{v.registrationNumber}</span>
                            <span className="text-[11px] text-slate-400">{v.truckType}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                            {v.tripsCount}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-200">
                            {formatInr(v.revenueInr)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                            {formatInr(v.expensesInr)}
                          </td>
                          <td
                            className={`py-2.5 text-right font-mono tabular-nums font-semibold ${
                              v.netProfitInr >= 0 ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {formatInr(v.netProfitInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Expense Ledger Table */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <h3 className="text-sm font-semibold text-white">Recorded Expenses</h3>
              <select
                aria-label="Filter expenses by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-1.5 text-xs text-white"
              >
                <option value="all">All Categories</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Date</th>
                    <th className="py-2 pr-3 font-medium">Truck</th>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 pr-3 font-medium">Notes</th>
                    <th className="py-2 pr-3 text-right font-medium">Amount</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                        No expenses recorded yet. Click Add Expense to start logging fleet costs.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-900/40">
                        <td className="py-2.5 pr-3 font-mono text-slate-300">{exp.date}</td>
                        <td className="py-2.5 pr-3 font-mono font-medium text-white">
                          {exp.truckRegistration || exp.truckId}
                        </td>
                        <td className="py-2.5 pr-3 text-orange-400 font-medium">{exp.category}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{exp.notes || '—'}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white font-semibold">
                          {formatInr(exp.amountInr)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void deleteExpense(exp.id)}
                            className="text-slate-400 hover:text-red-400 p-1"
                            aria-label="Delete expense"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* Fuel Intelligence KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Total Fuel Spend</span>
                <Fuel className="w-4 h-4 text-orange-400" />
              </div>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                {formatInr(fuelMetrics.totalFuelExpense)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <span className="text-xs text-slate-400 block">Diesel Consumed</span>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-white">
                {fuelMetrics.totalLiters.toLocaleString('en-IN')} L
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <span className="text-xs text-slate-400 block">Fleet Average Mileage</span>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-400">
                {fuelMetrics.averageMileageKmPerL} km/L
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
              <span className="text-xs text-slate-400 block">Fuel Cost Per KM</span>
              <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-orange-400">
                ₹{fuelMetrics.fuelCostPerKm}/km
              </p>
            </div>
          </div>

          {/* Vehicle-wise Fuel Chart & Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
              <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
                Vehicle-wise Fuel Spend &amp; Mileage
              </h3>
              <div className="mt-4 space-y-3.5">
                {fuelMetrics.byVehicle.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    No fuel fill logs yet. Click Log Fuel Fill to calculate mileage (km/L).
                  </p>
                ) : (
                  fuelMetrics.byVehicle.map((v) => {
                    const pct = Math.round((v.costInr / maxFuelCostVehicle) * 100);
                    return (
                      <div key={v.truckId}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-mono text-white font-medium">{v.registrationNumber}</span>
                          <span className="font-mono tabular-nums text-slate-300">
                            {formatInr(v.costInr)} · {v.mileageKmPerL} km/L
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(8, pct)}%` }}
                            className="h-full bg-orange-500 rounded-full"
                          />
                        </div>
                        <p className="mt-1 text-[11px] font-mono text-slate-400">
                          {v.distanceKm} km · ₹{v.costPerKm}/km
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
              <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
                Fuel Fill Log
              </h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Truck</th>
                      <th className="py-2 pr-3 font-medium">Station</th>
                      <th className="py-2 pr-3 text-right font-medium">Liters</th>
                      <th className="py-2 pr-3 text-right font-medium">Distance</th>
                      <th className="py-2 text-right font-medium">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {fuelRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-400">
                          No fuel fills recorded yet.
                        </td>
                      </tr>
                    ) : (
                      fuelRecords.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-3 font-mono text-slate-300">{r.date}</td>
                          <td className="py-2.5 pr-3 font-mono font-medium text-white">
                            {r.truckRegistration || r.truckId}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-400">{r.station || 'Fuel Pump'}</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-200">{r.liters} L</td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                            {r.distanceKm} km
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-white font-semibold">
                            {formatInr(r.costInr)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Add Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1426] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Log Fleet Expense</h3>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddExpense} className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-300 font-medium">Truck</span>
                <select
                  value={expenseForm.truckId || trucks[0]?.id || ''}
                  onChange={(e) => setExpenseForm((s) => ({ ...s, truckId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                >
                  {trucks.length === 0 ? (
                    <option value="">No trucks registered — add a truck first</option>
                  ) : (
                    trucks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.registrationNumber}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Category</span>
                  <select
                    value={expenseForm.category}
                    onChange={(e) =>
                      setExpenseForm((s) => ({ ...s, category: e.target.value as ExpenseCategory }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Amount (₹)</span>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 4200"
                    value={expenseForm.amountInr}
                    onChange={(e) => setExpenseForm((s) => ({ ...s, amountInr: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-slate-300 font-medium">Date</span>
                <input
                  type="date"
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm((s) => ({ ...s, date: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                />
              </label>
              <label className="block">
                <span className="text-slate-300 font-medium">Notes</span>
                <input
                  type="text"
                  placeholder="FASTag recharge / service details"
                  value={expenseForm.notes}
                  onChange={(e) => setExpenseForm((s) => ({ ...s, notes: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                />
              </label>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trucks.length === 0}
                  className="rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-4 py-2 font-semibold text-white"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Fuel Modal */}
      {showFuelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1426] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Add Fuel Record</h3>
              <button
                type="button"
                onClick={() => setShowFuelModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddFuel} className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-300 font-medium">Truck</span>
                <select
                  value={fuelForm.truckId || trucks[0]?.id || ''}
                  onChange={(e) => setFuelForm((s) => ({ ...s, truckId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                >
                  {trucks.length === 0 ? (
                    <option value="">No trucks registered — add a truck first</option>
                  ) : (
                    trucks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.registrationNumber}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Diesel (Liters)</span>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    placeholder="180"
                    value={fuelForm.liters}
                    onChange={(e) => setFuelForm((s) => ({ ...s, liters: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Total Cost (₹)</span>
                  <input
                    type="number"
                    min="1"
                    placeholder="16800"
                    value={fuelForm.costInr}
                    onChange={(e) => setFuelForm((s) => ({ ...s, costInr: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Trip Distance (km)</span>
                  <input
                    type="number"
                    min="1"
                    placeholder="720"
                    value={fuelForm.distanceKm}
                    onChange={(e) => setFuelForm((s) => ({ ...s, distanceKm: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Odometer (km)</span>
                  <input
                    type="number"
                    min="0"
                    placeholder="142500"
                    value={fuelForm.odometerKm}
                    onChange={(e) => setFuelForm((s) => ({ ...s, odometerKm: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                    required
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Fuel Station</span>
                  <input
                    type="text"
                    value={fuelForm.station}
                    onChange={(e) => setFuelForm((s) => ({ ...s, station: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Date</span>
                  <input
                    type="date"
                    value={fuelForm.date}
                    onChange={(e) => setFuelForm((s) => ({ ...s, date: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  />
                </label>
              </div>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFuelModal(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trucks.length === 0}
                  className="rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-4 py-2 font-semibold text-white"
                >
                  Save Fuel Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
