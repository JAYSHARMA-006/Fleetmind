import React from 'react';
import { Bell, CheckCircle2, Clock, IndianRupee, Navigation, Truck as TruckIcon } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { buildMonthlySeries, calculateFleetKPIs, formatInr } from '../utils/analytics';

interface OverviewModuleProps {
  onNavigate: (tab: string) => void;
}

export const OverviewModule: React.FC<OverviewModuleProps> = ({ onNavigate }) => {
  const { trucks, trips, expenses, fuelRecords, notifications, markNotificationRead } = useFleet();
  const kpis = calculateFleetKPIs(trucks, trips, expenses, { preset: 'all' });
  const monthlySeries = buildMonthlySeries(trips, expenses, fuelRecords);
  const maxSeriesVal = Math.max(
    1000,
    ...monthlySeries.map((m) => Math.max(m.revenue, m.expenses))
  );

  const statCards = [
    { label: 'Total Trucks', value: String(kpis.totalTrucks), icon: TruckIcon, tab: 'fleet' },
    { label: 'Active Trucks', value: String(kpis.activeTrucks), icon: Navigation, tab: 'fleet' },
    { label: 'Available Trucks', value: String(kpis.availableTrucks), icon: CheckCircle2, tab: 'fleet' },
    { label: 'Ongoing Trips', value: String(kpis.ongoingTrips), icon: Clock, tab: 'trips' },
    { label: 'Total Expenses', value: formatInr(kpis.totalExpenses), icon: IndianRupee, tab: 'expenses' },
    { label: 'Total Revenue', value: formatInr(kpis.totalRevenue), icon: IndianRupee, tab: 'analytics' },
  ];

  const recentTrips = trips.slice(0, 5);
  const upcomingDeliveries = trips.filter((t) => t.status === 'scheduled' || t.status === 'picked_up' || t.status === 'in_transit');

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className="text-left rounded-xl border border-slate-800 bg-[#0B1426] p-4 hover:border-orange-500/40 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-400">
                <span className="text-xs font-medium">{card.label}</span>
                <Icon className="w-4 h-4 text-orange-400" />
              </div>
              <p className="mt-2.5 text-xl sm:text-2xl font-bold text-white font-mono tabular-nums">
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Fleet Performance Chart & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-semibold text-white">Fleet Performance (Revenue vs Expenses)</h3>
              <p className="text-xs text-slate-400">Derived directly from recorded trips and expense ledger</p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="text-orange-400 font-medium">Revenue</span>
              <span className="text-slate-400 font-medium">Expenses</span>
            </div>
          </div>

          {monthlySeries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No trip or expense history recorded yet. Log a trip or expense to render performance charts.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 items-end h-52 pt-4">
              {monthlySeries.map((m) => {
                const revPct = Math.max(8, Math.round((m.revenue / maxSeriesVal) * 100));
                const expPct = Math.max(8, Math.round((m.expenses / maxSeriesVal) * 100));
                return (
                  <div key={m.month} className="flex flex-col items-center h-full justify-end">
                    <div className="flex items-end gap-2 w-full justify-center h-36">
                      <div
                        title={`Revenue: ${formatInr(m.revenue)}`}
                        style={{ height: `${revPct}%` }}
                        className="w-7 rounded-t-md bg-orange-500 transition-all"
                      />
                      <div
                        title={`Expenses: ${formatInr(m.expenses)}`}
                        style={{ height: `${expPct}%` }}
                        className="w-7 rounded-t-md bg-slate-600 transition-all"
                      />
                    </div>
                    <p className="mt-2 text-xs font-mono text-slate-300">{m.month}</p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400">
                      {formatInr(m.revenue - m.expenses)} net
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0B1426] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-semibold text-white">Recent Notifications</h3>
              <button
                type="button"
                onClick={() => onNavigate('notifications')}
                className="text-xs font-medium text-orange-400 hover:text-orange-300"
              >
                View all
              </button>
            </div>
            <div className="mt-3 space-y-2.5">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No operational alerts yet. Notifications will appear here as trips and loads update.
                </p>
              ) : (
                notifications.slice(0, 4).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      n.read
                        ? 'border-slate-800/70 bg-[#070D1A]/60 text-slate-400'
                        : 'border-orange-500/30 bg-orange-500/5 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Bell className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        {n.title}
                      </span>
                      {!n.read && <span className="text-[10px] font-medium text-orange-400">Unread</span>}
                    </div>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2">{n.message}</p>
                  </button>
                ))
              )}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Net Fleet Profit</span>
            <span className="font-mono tabular-nums font-semibold text-emerald-400">
              {formatInr(kpis.netProfit)}
            </span>
          </div>
        </div>
      </div>

      {/* Recent Trips, Upcoming Deliveries & Truck Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-base font-semibold text-white">Recent Trips & Upcoming Deliveries</h3>
            <button
              type="button"
              onClick={() => onNavigate('trips')}
              className="text-xs font-medium text-orange-400 hover:text-orange-300"
            >
              Manage Trips
            </button>
          </div>

          <div className="mt-3 overflow-x-auto">
            {recentTrips.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No trips dispatched yet. Create a trip to track corridor progress.
              </p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Corridor</th>
                    <th className="py-2 pr-3 font-medium">Truck</th>
                    <th className="py-2 pr-3 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {recentTrips.map((tr) => (
                    <tr key={tr.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-3 font-medium text-white">
                        {tr.origin} → {tr.destination}
                        <span className="block text-[11px] text-slate-400">{tr.pickupDate}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300">{tr.truckRegistration || tr.truckId}</td>
                      <td className="py-2.5 pr-3 capitalize text-slate-300">{tr.status.replace('_', ' ')}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-white">
                        {formatInr(tr.revenueInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Active deliveries in transit or scheduled: <strong className="text-white">{upcomingDeliveries.length}</strong>
          </p>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-base font-semibold text-white">Truck Status Snapshot</h3>
            <button
              type="button"
              onClick={() => onNavigate('fleet')}
              className="text-xs font-medium text-orange-400 hover:text-orange-300"
            >
              Open Fleet
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {trucks.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No trucks registered yet. Add your first vehicle in My Fleet.
              </p>
            ) : (
              trucks.slice(0, 5).map((truck) => (
                <div
                  key={truck.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#070D1A] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-white">{truck.registrationNumber}</p>
                    <p className="text-slate-400">
                      {truck.truckType} · {truck.currentLocation}
                    </p>
                  </div>
                  <span
                    className={`font-medium ${
                      truck.availabilityStatus === 'Available'
                        ? 'text-emerald-400'
                        : truck.availabilityStatus === 'On Trip'
                        ? 'text-orange-400'
                        : 'text-amber-400'
                    }`}
                  >
                    {truck.availabilityStatus}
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
