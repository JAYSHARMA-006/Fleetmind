import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Eye, ShieldAlert, ShieldCheck, Trash2, Truck as TruckIcon, X } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import type { Truck } from '../../types/fleet';
import { ConfirmActionModal } from './ConfirmActionModal';

interface AdminFleetTripsMarketplaceProps {
  mode: 'vehicles' | 'trips' | 'marketplace';
}

type MarketplaceTab =
  | 'cargo_listings'
  | 'available_trucks'
  | 'requested'
  | 'confirmed'
  | 'cancelled'
  | 'completed'
  | 'reported';

export const AdminFleetTripsMarketplace: React.FC<AdminFleetTripsMarketplaceProps> = ({ mode }) => {
  const {
    trucks,
    documents,
    allUsers,
    trips,
    cargoListings,
    bookings,
    adminVerifyTruck,
    adminRemoveSuspiciousTruck,
    adminResolveListingReport,
  } = useFleet();

  const [inspectTruck, setInspectTruck] = useState<Truck | null>(null);
  const [suspendTruckTarget, setSuspendTruckTarget] = useState<Truck | null>(null);
  const [mpTab, setMpTab] = useState<MarketplaceTab>('cargo_listings');
  const [fraudListingId, setFraudListingId] = useState<string | null>(null);
  const [tripStatusFilter, setTripStatusFilter] = useState<string>('all');

  const ownerMap = useMemo(() => {
    const m = new Map<string, string>();
    allUsers.forEach((u) => m.set(u.uid, u.companyName || u.displayName));
    return m;
  }, [allUsers]);

  if (mode === 'vehicles') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Centralized Vehicle Database</h2>
            <p className="text-xs text-slate-400">
              Audit registration numbers, insurance & fitness expiries, RC documents, and suspend suspicious listings.
            </p>
          </div>
          <span className="text-xs font-mono text-orange-400">{trucks.length} Registered Vehicles</span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Registration & Type</th>
                <th className="py-3 px-4">Capacity & Fuel</th>
                <th className="py-3 px-4">Owner & Driver</th>
                <th className="py-3 px-4">Insurance / Fitness</th>
                <th className="py-3 px-4">Availability & KYC</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {trucks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No vehicles registered yet.
                  </td>
                </tr>
              ) : (
                trucks.map((tk) => (
                  <tr key={tk.id} className="hover:bg-slate-900/40">
                    <td className="py-3 px-4">
                      <p className="font-mono font-bold text-white">{tk.registrationNumber}</p>
                      <p className="text-[11px] text-slate-400">{tk.truckType}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-slate-200">{tk.capacityTons} Tons</span>
                      <span className="block text-[11px] text-slate-400">{tk.fuelType} · {tk.currentLocation}</span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-200">{ownerMap.get(tk.ownerId) || tk.ownerId}</p>
                      <p className="text-[11px] text-slate-400">{tk.driverName || 'No Driver Assigned'}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      <p>Ins: {tk.insuranceExpiry}</p>
                      <p className="text-slate-400">Fit: {tk.fitnessExpiry}</p>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <span className="inline-block rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                        {tk.availabilityStatus}
                      </span>
                      <span
                        className={`ml-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          tk.verified ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {tk.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectTruck(tk)}
                        className="rounded-lg border border-slate-700 bg-[#050914] p-1.5 text-slate-300 hover:text-white"
                        title="Review Vehicle Documents"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void adminVerifyTruck(tk.id, !tk.verified)}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
                      >
                        {tk.verified ? 'Revoke' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSuspendTruckTarget(tk)}
                        className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300"
                      >
                        Suspend
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {inspectTruck && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0A1120] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Vehicle Documents: {inspectTruck.registrationNumber}
                </h3>
                <button type="button" onClick={() => setInspectTruck(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 text-xs">
                {documents.filter((d) => d.truckId === inspectTruck.id).length === 0 ? (
                  <p className="text-slate-400">
                    System metadata verified: Insurance valid until {inspectTruck.insuranceExpiry}, Fitness valid until{' '}
                    {inspectTruck.fitnessExpiry}.
                  </p>
                ) : (
                  documents
                    .filter((d) => d.truckId === inspectTruck.id)
                    .map((docItem) => (
                      <div
                        key={docItem.id}
                        className="rounded-xl bg-[#050914] border border-slate-800 p-3 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-white">{docItem.docType}</p>
                          <p className="text-[11px] text-slate-400">{docItem.fileName}</p>
                        </div>
                        <span className="font-mono text-[11px] text-orange-400">Exp {docItem.expiryDate}</span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}

        <ConfirmActionModal
          open={Boolean(suspendTruckTarget)}
          title={`Suspend Vehicle: ${suspendTruckTarget?.registrationNumber || ''}`}
          description="Suspending a suspicious vehicle sets its availability to Inactive and removes verification status."
          confirmLabel="Suspend Vehicle"
          tone="danger"
          requireReason
          onCancel={() => setSuspendTruckTarget(null)}
          onConfirm={async (reason) => {
            if (suspendTruckTarget) {
              await adminRemoveSuspiciousTruck(suspendTruckTarget.id, reason);
              setSuspendTruckTarget(null);
            }
          }}
        />
      </div>
    );
  }

  if (mode === 'trips') {
    const visibleTrips = trips.filter((t) => tripStatusFilter === 'all' || t.status === tripStatusFilter);
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Platform Trip & Corridor Monitor</h2>
            <p className="text-xs text-slate-400">
              Supervise active corridor movements, scheduled dispatches, e-POD completions, and route deviation alerts.
            </p>
          </div>
          <select
            aria-label="Filter trips by status"
            value={tripStatusFilter}
            onChange={(e) => setTripStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#050914] px-3 py-1.5 text-xs text-slate-200"
          >
            <option value="all">All Trips ({trips.length})</option>
            <option value="in_transit">In Transit</option>
            <option value="scheduled">Scheduled</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[840px]">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Corridor</th>
                <th className="py-3 px-4">Truck & Driver</th>
                <th className="py-3 px-4">Cargo</th>
                <th className="py-3 px-4">Distance / Freight Value</th>
                <th className="py-3 px-4">Status & Safety</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {visibleTrips.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No trips match this filter yet.
                  </td>
                </tr>
              ) : (
                visibleTrips.map((tr) => (
                  <tr key={tr.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-white">
                        {tr.origin} → {tr.destination}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">Pickup: {tr.pickupDate}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-orange-400">{tr.truckRegistration || tr.truckId}</p>
                      <p className="text-[11px] text-slate-400">{tr.driverName || 'Unassigned'}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{tr.cargoDescription || 'Commercial Freight'}</td>
                    <td className="py-3 px-4 font-mono">
                      <p className="text-white">₹{tr.revenueInr.toLocaleString('en-IN')}</p>
                      <p className="text-[11px] text-slate-400">{tr.distanceKm} km</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-200">
                        {tr.status.replace('_', ' ')}
                      </span>
                      {tr.deviationAlert && (
                        <span className="ml-2 inline-flex items-center gap-1 text-red-400 text-[11px] font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Route Alert
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // marketplace mode
  const reportedCount = cargoListings.filter((l) => l.status === 'reported').length;
  const mpTabs: { id: MarketplaceTab; label: string }[] = [
    { id: 'cargo_listings', label: `All Cargo (${cargoListings.length})` },
    { id: 'available_trucks', label: `Available Trucks (${trucks.filter((t) => t.availabilityStatus === 'Available').length})` },
    { id: 'requested', label: `Booking Requests (${bookings.filter((b) => b.status === 'requested').length})` },
    { id: 'confirmed', label: `Confirmed (${bookings.filter((b) => b.status === 'confirmed').length})` },
    { id: 'cancelled', label: `Cancelled (${bookings.filter((b) => b.status === 'cancelled').length})` },
    { id: 'completed', label: `Completed (${bookings.filter((b) => b.status === 'completed').length})` },
    { id: 'reported', label: `Reported (${reportedCount})` },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Marketplace Oversight & Fraud Control</h2>
          <p className="text-xs text-slate-400">
            Supervise cargo postings, available capacity, booking states, and remove fraudulent or duplicate listings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mpTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMpTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                mpTab === t.id
                  ? 'bg-orange-500 text-white'
                  : 'border border-slate-800 bg-[#050914] text-slate-300 hover:border-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {mpTab === 'available_trucks' ? (
        (() => {
          const availableTrucks = trucks.filter((t) => t.availabilityStatus === 'Available');
          if (availableTrucks.length === 0) {
            return (
              <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center text-xs text-slate-400">
                No available trucks listed in the marketplace yet.
              </div>
            );
          }
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableTrucks.map((tk) => (
                <div key={tk.id} className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-white flex items-center gap-2">
                      <TruckIcon className="w-4 h-4 text-orange-400" />
                      {tk.registrationNumber}
                    </span>
                    <span className="text-emerald-400 font-semibold">{tk.availabilityStatus}</span>
                  </div>
                  <p className="text-slate-300">
                    {tk.truckType} · {tk.capacityTons}T · Hub: {tk.currentLocation}
                  </p>
                </div>
              ))}
            </div>
          );
        })()
      ) : mpTab === 'cargo_listings' || mpTab === 'reported' ? (
        <div className="space-y-3">
          {(() => {
            const visibleListings = cargoListings.filter((l) =>
              mpTab === 'reported' ? l.status === 'reported' : true
            );
            if (visibleListings.length === 0) {
              return (
                <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center text-xs text-slate-400">
                  {mpTab === 'reported'
                    ? 'No reported cargo listings awaiting review.'
                    : 'No cargo listings posted yet.'}
                </div>
              );
            }
            return visibleListings.map((listing) => (
              <div
                key={listing.id}
                className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">
                      {listing.pickupLocation} → {listing.deliveryLocation}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        listing.status === 'reported'
                          ? 'bg-red-500/15 text-red-300'
                          : listing.status === 'cancelled'
                          ? 'bg-slate-700 text-slate-300'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {listing.status}
                    </span>
                  </div>
                  <p className="text-slate-400">
                    {listing.companyName} · {listing.cargoType} ({listing.weightTons}T) · ₹
                    {listing.offeredPriceInr.toLocaleString('en-IN')}
                  </p>
                  {listing.reportedReason && (
                    <p className="text-red-300">Flag reason: {listing.reportedReason}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {listing.status === 'reported' && (
                    <button
                      type="button"
                      onClick={() => void adminResolveListingReport(listing.id, 'open', 'Verified legitimate by Admin')}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-emerald-300 font-semibold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Restore Listing
                    </button>
                  )}
                  {listing.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => setFraudListingId(listing.id)}
                      className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-red-300 font-semibold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove Fraudulent
                    </button>
                  )}
                </div>
              </div>
            ));
          })()}
        </div>
      ) : (
        <div className="space-y-3">
          {bookings.filter((b) => b.status === mpTab).length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center text-xs text-slate-400">
              No bookings currently in "{mpTab}" state.
            </div>
          ) : (
            bookings
              .filter((b) => b.status === mpTab)
              .map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      Booking {b.id} · Truck {b.truckRegistration || b.truckId}
                    </p>
                    <p className="text-slate-400 mt-0.5">
                      Match Score: {b.matchScore}% · Offered: ₹{b.offeredPriceInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <span className="rounded-md bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold uppercase text-orange-300">
                    {b.status}
                  </span>
                </div>
              ))
          )}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(fraudListingId)}
        title="Remove Fraudulent Marketplace Listing"
        description="This immediately cancels the cargo listing across FleetMind and logs the moderation reason in auditLogs."
        confirmLabel="Remove Listing"
        tone="danger"
        requireReason
        onCancel={() => setFraudListingId(null)}
        onConfirm={async (reason) => {
          if (fraudListingId) {
            await adminResolveListingReport(fraudListingId, 'cancelled', reason);
            setFraudListingId(null);
          }
        }}
      />
    </div>
  );
};
