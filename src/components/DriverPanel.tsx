import React, { useState } from 'react';
import { Bell, CheckCircle2, ClipboardCheck, MapPin, Navigation, Truck as TruckIcon } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import type { DriverAvailability, TripStatus } from '../types/fleet';

export const DriverPanel: React.FC = () => {
  const {
    profile,
    drivers,
    trips,
    trucks,
    notifications,
    updateTripStatus,
    setDriverAvailability,
    markNotificationRead,
  } = useFleet();

  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});

  // Locate current driver record in demo or authenticated scope
  const currentDriver =
    drivers.find((d) => d.driverUid === profile?.uid || d.name === profile?.displayName) || drivers[0];

  const assignedTrips = trips.filter(
    (t) =>
      !currentDriver ||
      t.driverId === currentDriver.id ||
      t.driverUid === profile?.uid ||
      t.driverName === currentDriver.name
  );

  const activeTrips = assignedTrips.filter((t) => t.status !== 'delivered' && t.status !== 'cancelled');
  const completedTrips = assignedTrips.filter((t) => t.status === 'delivered');

  const assignedTruck = trucks.find((tk) => tk.id === currentDriver?.assignedTruckId);

  const handleStageAdvance = async (tripId: string, nextStatus: TripStatus) => {
    const note = proofNotes[tripId]?.trim();
    await updateTripStatus(tripId, nextStatus, note || undefined);
  };

  return (
    <div className="space-y-6">
      {/* Driver Top Card & Availability */}
      <div className="rounded-2xl border border-slate-800 bg-[#0B1426] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-orange-400">Driver Operations Console</p>
          <h2 className="mt-1 text-xl font-bold text-white">
            {currentDriver?.name || profile?.displayName || 'Driver'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Assigned Truck:{' '}
            <span className="font-mono text-white font-semibold">
              {assignedTruck ? `${assignedTruck.registrationNumber} (${assignedTruck.truckType})` : 'Not assigned'}
            </span>
          </p>
        </div>

        {currentDriver && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 mr-1">Duty Status:</span>
            {(['Available', 'On Duty', 'Off Duty'] as DriverAvailability[]).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => void setDriverAvailability(currentDriver.id, status)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-colors ${
                  currentDriver.availabilityStatus === status
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-700 bg-[#070D1A] text-slate-300 hover:text-white'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Assigned Active Trips (Strictly NO Transporter financial data shown) */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold text-white">
          Assigned Active Trips ({activeTrips.length})
        </h3>
        {activeTrips.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-8 text-center text-xs text-slate-400">
            No active trips assigned right now. Keep your duty status Available for dispatch alerts.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeTrips.map((trip) => (
              <div
                key={trip.id}
                className="rounded-xl border border-slate-800 bg-[#0B1426] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Navigation className="w-4 h-4 text-orange-400" />
                      {trip.origin} → {trip.destination}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {trip.cargoDescription || 'Assigned Cargo'} · Pickup {trip.pickupDate}
                    </p>
                  </div>
                  <span className="text-xs font-semibold capitalize text-orange-400">
                    {trip.status.replace('_', ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-[#070D1A] border border-slate-800 p-2.5">
                    <span className="text-[11px] text-slate-400 block">Vehicle</span>
                    <span className="font-mono text-white font-medium">
                      {trip.truckRegistration || trip.truckId}
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#070D1A] border border-slate-800 p-2.5">
                    <span className="text-[11px] text-slate-400 block">Distance</span>
                    <span className="font-mono text-white font-medium">{trip.distanceKm} km</span>
                  </div>
                  <div className="rounded-lg bg-[#070D1A] border border-slate-800 p-2.5">
                    <span className="text-[11px] text-slate-400 block">Est. ETA</span>
                    <span className="font-mono text-white font-medium">{trip.etaHours ?? '--'} hrs</span>
                  </div>
                </div>

                {/* Delivery Proof & Stage Update */}
                <div className="space-y-2.5 pt-2 border-t border-slate-800 text-xs">
                  <label className="block">
                    <span className="text-slate-300 font-medium flex items-center gap-1.5">
                      <ClipboardCheck className="w-3.5 h-3.5 text-orange-400" />
                      Delivery Proof / POD Note (E-Way Bill / Consignee Sign-off)
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. POD #FM-8821 signed by warehouse manager"
                      value={proofNotes[trip.id] ?? trip.deliveryProofNote ?? ''}
                      onChange={(e) => setProofNotes((p) => ({ ...p, [trip.id]: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    />
                  </label>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStageAdvance(trip.id, 'picked_up')}
                      className="rounded-lg border border-slate-700 hover:border-orange-500 px-3 py-1.5 font-medium text-slate-200"
                    >
                      Mark Picked Up
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStageAdvance(trip.id, 'in_transit')}
                      className="rounded-lg border border-slate-700 hover:border-orange-500 px-3 py-1.5 font-medium text-slate-200"
                    >
                      Mark In Transit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStageAdvance(trip.id, 'delivered')}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-semibold text-white"
                    >
                      Confirm Delivery &amp; POD
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Trip History & Operational Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <TruckIcon className="w-4 h-4 text-orange-400" />
            Completed Trip History ({completedTrips.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {completedTrips.length === 0 ? (
              <p className="text-xs text-slate-400 py-4">No completed deliveries recorded yet.</p>
            ) : (
              completedTrips.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                      {tr.origin} → {tr.destination}
                    </p>
                    <p className="text-slate-400 mt-0.5">
                      {tr.pickupDate} · {tr.distanceKm} km · {tr.deliveryProofNote || 'POD Verified'}
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
            Dispatch Notifications
          </h3>
          <div className="mt-3 space-y-2.5">
            {(() => {
              const dispatchAlerts = notifications
                .filter((n) => n.type === 'trip' || n.type === 'booking' || n.type === 'load_match')
                .slice(0, 4);
              if (dispatchAlerts.length === 0) {
                return <p className="text-xs text-slate-400 py-4">No dispatch notifications yet.</p>;
              }
              return dispatchAlerts.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void markNotificationRead(n.id)}
                  className="w-full text-left rounded-lg border border-slate-800 bg-[#070D1A] p-3 text-xs hover:border-orange-500/40"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-white">
                    <Bell className="w-3.5 h-3.5 text-orange-400" />
                    {n.title}
                  </div>
                  <p className="mt-1 text-slate-400">{n.message}</p>
                </button>
              ));
            })()}
          </div>
        </div>
      </div>
    </div>
  );
};
