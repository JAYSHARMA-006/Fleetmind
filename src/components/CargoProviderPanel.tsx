import React, { useState } from 'react';
import { Building2, CheckCircle2, PackagePlus, ShieldCheck, Truck as TruckIcon } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { formatInr } from '../utils/analytics';

export const CargoProviderPanel: React.FC = () => {
  const {
    profile,
    cargoListings,
    bookings,
    trucks,
    transporters,
    trips,
    createCargoListing,
    updateBookingStatus,
  } = useFleet();

  const [form, setForm] = useState({
    pickupLocation: 'Delhi',
    deliveryLocation: 'Jaipur',
    cargoType: 'FMCG & Packaged Goods',
    weightTons: '15',
    requiredTruckType: '32ft Container',
    pickupDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    offeredPriceInr: '42000',
  });
  const [submitting, setSubmitting] = useState(false);

  const handlePostCargo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCargoListing({
        companyName: profile?.companyName || profile?.displayName || 'Shipper Enterprise',
        pickupLocation: form.pickupLocation.trim(),
        deliveryLocation: form.deliveryLocation.trim(),
        cargoType: form.cargoType.trim(),
        weightTons: Number(form.weightTons) || 10,
        requiredTruckType: form.requiredTruckType,
        pickupDate: form.pickupDate,
        offeredPriceInr: Number(form.offeredPriceInr) || 15000,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const myListings = cargoListings.filter(
    (l) => !profile || l.providerId === profile.uid
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Cargo Provider &amp; Shipper Workspace</h2>
        <p className="text-xs text-slate-400">
          Post transportation requirements, review carrier booking requests, and track active consignments.
        </p>
      </div>

      {/* Post Cargo Requirement + Booking Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <PackagePlus className="w-4 h-4 text-orange-400" />
            <h3 className="text-sm font-semibold text-white">Post New Cargo Requirement</h3>
          </div>
          <form onSubmit={handlePostCargo} className="mt-4 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-300 font-medium">Pickup City</span>
                <input
                  type="text"
                  value={form.pickupLocation}
                  onChange={(e) => setForm((s) => ({ ...s, pickupLocation: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                />
              </label>
              <label className="block">
                <span className="text-slate-300 font-medium">Delivery City</span>
                <input
                  type="text"
                  value={form.deliveryLocation}
                  onChange={(e) => setForm((s) => ({ ...s, deliveryLocation: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                />
              </label>
            </div>
            <label className="block">
              <span className="text-slate-300 font-medium">Cargo Type</span>
              <input
                type="text"
                value={form.cargoType}
                onChange={(e) => setForm((s) => ({ ...s, cargoType: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-300 font-medium">Weight (Tons)</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  value={form.weightTons}
                  onChange={(e) => setForm((s) => ({ ...s, weightTons: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                  required
                />
              </label>
              <label className="block">
                <span className="text-slate-300 font-medium">Required Truck</span>
                <select
                  value={form.requiredTruckType}
                  onChange={(e) => setForm((s) => ({ ...s, requiredTruckType: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                >
                  <option value="32ft Container">32ft Container</option>
                  <option value="20ft Container">20ft Container</option>
                  <option value="14ft Eicher">14ft Eicher</option>
                  <option value="Open Body 10-Wheeler">Open Body 10-Wheeler</option>
                  <option value="Trailer 40ft">Trailer 40ft</option>
                  <option value="Reefer Truck">Reefer Truck</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-300 font-medium">Pickup Date</span>
                <input
                  type="date"
                  value={form.pickupDate}
                  onChange={(e) => setForm((s) => ({ ...s, pickupDate: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  required
                />
              </label>
              <label className="block">
                <span className="text-slate-300 font-medium">Offered Freight (₹)</span>
                <input
                  type="number"
                  min="1000"
                  value={form.offeredPriceInr}
                  onChange={(e) => setForm((s) => ({ ...s, offeredPriceInr: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white font-mono"
                  required
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2.5 font-semibold text-white"
            >
              {submitting ? 'Publishing Load...' : 'Publish Cargo to Marketplace'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
            Incoming Carrier Booking Requests ({bookings.length})
          </h3>
          <div className="mt-3 space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {bookings.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No carrier booking requests yet.
              </p>
            ) : (
              bookings.map((b) => {
                const listing = cargoListings.find((l) => l.id === b.listingId);
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-slate-800 bg-[#070D1A] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {listing ? `${listing.pickupLocation} → ${listing.deliveryLocation}` : b.listingId}
                      </p>
                      <p className="text-slate-400 mt-0.5">
                        Truck: <span className="font-mono text-slate-200">{b.truckRegistration || b.truckId}</span> · Match{' '}
                        <span className="text-orange-400 font-mono">{b.matchScore}%</span> ·{' '}
                        <span className="font-mono text-white">{formatInr(b.offeredPriceInr)}</span>
                      </p>
                      {b.notes && <p className="text-[11px] text-slate-500 mt-1">{b.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      {b.status === 'requested' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void updateBookingStatus(b.id, 'confirmed')}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 font-semibold text-white"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => void updateBookingStatus(b.id, 'rejected')}
                            className="rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 px-3 py-1.5 font-medium"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="capitalize font-semibold text-emerald-400">{b.status}</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Verified Transporters & Available Trucks + Posted Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-orange-400" />
            Verified Transporters &amp; Suitable Trucks
          </h3>
          <div className="mt-3 space-y-2.5">
            {transporters.length === 0 && trucks.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No verified transporters or trucks available yet.
              </p>
            ) : (
              <>
                {transporters.map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white flex items-center gap-1.5">
                        {tr.companyName}
                        {tr.verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />}
                      </p>
                      <p className="text-slate-400">
                        {tr.city} · {tr.fleetSize} trucks · {tr.serviceCorridors || 'Pan-India'}
                      </p>
                    </div>
                    <span className="font-mono text-orange-400">{tr.rating ?? 4.8} ★</span>
                  </div>
                ))}
                {trucks.slice(0, 3).map((tk) => (
                  <div
                    key={tk.id}
                    className="rounded-lg border border-slate-800/80 bg-[#070D1A]/70 p-3 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <TruckIcon className="w-4 h-4 text-orange-400" />
                      <div>
                        <span className="font-mono font-medium text-white">{tk.registrationNumber}</span>
                        <span className="block text-[11px] text-slate-400">
                          {tk.truckType} ({tk.capacityTons}T) · at {tk.currentLocation}
                        </span>
                      </div>
                    </div>
                    <span className="text-emerald-400 font-medium">{tk.availabilityStatus}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            My Cargo Posts &amp; Active Shipments ({myListings.length})
          </h3>
          <div className="mt-3 space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
            {myListings.length === 0 && trips.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No cargo posts or active shipments yet.
              </p>
            ) : (
              <>
                {myListings.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {l.pickupLocation} → {l.deliveryLocation}
                      </p>
                      <p className="text-slate-400">
                        {l.cargoType} · {l.weightTons}T · {l.requiredTruckType} · {l.pickupDate}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-white font-semibold block">
                        {formatInr(l.offeredPriceInr)}
                      </span>
                      <span className="capitalize text-[11px] text-orange-400">{l.status}</span>
                    </div>
                  </div>
                ))}
                {trips.slice(0, 2).map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-lg border border-slate-800/80 bg-[#070D1A]/70 p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-medium text-white">
                        Shipment: {tr.origin} → {tr.destination}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        Truck {tr.truckRegistration} · ETA {tr.etaHours ?? '--'}h
                      </span>
                    </div>
                    <span className="capitalize text-emerald-400 font-medium">{tr.status.replace('_', ' ')}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
