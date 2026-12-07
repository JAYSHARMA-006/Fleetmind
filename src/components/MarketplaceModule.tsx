import React, { useMemo, useState } from 'react';
import { Flag, Plus, Repeat, Search, Sparkles } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { formatInr } from '../utils/analytics';
import { calculateLoadMatch, findBestMatchesForFleet } from '../utils/loadMatcher';
import type { CargoListing, Truck } from '../types/fleet';

export const MarketplaceModule: React.FC = () => {
  const {
    profile,
    trucks,
    trips,
    cargoListings,
    bookings,
    createCargoListing,
    requestLoadBooking,
    updateBookingStatus,
    reportCargoListing,
  } = useFleet();

  const [locationSearch, setLocationSearch] = useState('');
  const [truckTypeFilter, setTruckTypeFilter] = useState('all');
  const [returnLoadsOnly, setReturnLoadsOnly] = useState(false);
  const [selectedTruckId, setSelectedTruckId] = useState<string>(trucks[0]?.id || '');

  const [showPostModal, setShowPostModal] = useState(false);
  const [postForm, setPostForm] = useState({
    pickupLocation: 'Delhi',
    deliveryLocation: 'Jaipur',
    cargoType: 'Industrial Machinery',
    weightTons: '14',
    requiredTruckType: '32ft MXL Container',
    pickupDate: '2026-12-09',
    offeredPriceInr: '31000',
  });
  const [postError, setPostError] = useState('');

  const [bookingListing, setBookingListing] = useState<{
    listing: CargoListing;
    truck: Truck;
    score: number;
  } | null>(null);
  const [bookingNotes, setBookingNotes] = useState('');

  const activeTruck = trucks.find((t) => t.id === selectedTruckId) || trucks[0];

  const matchedListings = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    const open = cargoListings.filter((l) => l.status === 'open');

    const withScores = open.map((listing) => {
      if (activeTruck) {
        return calculateLoadMatch(activeTruck, listing, trips);
      }
      const best = findBestMatchesForFleet(trucks, [listing], trips)[0];
      return (
        best || {
          listing,
          truck: trucks[0],
          score: 60,
          isReturnLoad: false,
          reasons: ['Add a truck in My Fleet to compute exact capacity and return-corridor score.'],
        }
      );
    });

    return withScores
      .filter((m) => {
        if (returnLoadsOnly && !m.isReturnLoad) return false;
        if (truckTypeFilter !== 'all' && m.listing.requiredTruckType !== truckTypeFilter) return false;
        if (!q) return true;
        return (
          m.listing.pickupLocation.toLowerCase().includes(q) ||
          m.listing.deliveryLocation.toLowerCase().includes(q) ||
          m.listing.cargoType.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.score - a.score);
  }, [cargoListings, activeTruck, trucks, trips, locationSearch, truckTypeFilter, returnLoadsOnly]);

  const handlePostCargo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostError('');
    const weight = Number(postForm.weightTons);
    const price = Number(postForm.offeredPriceInr);
    if (!Number.isFinite(weight) || weight <= 0 || weight > 200) {
      setPostError('Weight must be between 1 and 200 tons.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setPostError('Offered price must be greater than ₹0.');
      return;
    }
    await createCargoListing({
      companyName: profile?.companyName || profile?.displayName || 'Verified Shipper',
      pickupLocation: postForm.pickupLocation.trim(),
      deliveryLocation: postForm.deliveryLocation.trim(),
      cargoType: postForm.cargoType.trim(),
      weightTons: weight,
      requiredTruckType: postForm.requiredTruckType,
      pickupDate: postForm.pickupDate,
      offeredPriceInr: price,
    });
    setShowPostModal(false);
  };

  const handleConfirmBookingRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingListing) return;
    await requestLoadBooking({
      listing: bookingListing.listing,
      truck: bookingListing.truck,
      matchScore: bookingListing.score,
      notes: bookingNotes,
    });
    setBookingListing(null);
    setBookingNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Search, Match Control & Post Cargo Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search loads by city or cargo"
                value={locationSearch}
                onChange={(e) => setLocationSearch(e.target.value)}
                placeholder="Search Delhi, Jaipur, Auto Parts..."
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by required truck type"
              value={truckTypeFilter}
              onChange={(e) => setTruckTypeFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-xs text-slate-200 focus:border-orange-500 focus:outline-none"
            >
              <option value="all">All Truck Types</option>
              <option value="32ft MXL Container">32ft MXL Container</option>
              <option value="20ft Closed Container">20ft Closed Container</option>
              <option value="Open Body 24T">Open Body 24T</option>
              <option value="Reefer 15T">Reefer 15T</option>
            </select>

            {trucks.length > 0 && (
              <select
                aria-label="Match loads against truck"
                value={selectedTruckId}
                onChange={(e) => setSelectedTruckId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-xs text-orange-300 focus:border-orange-500 focus:outline-none"
              >
                {trucks.map((t) => (
                  <option key={t.id} value={t.id}>
                    Match Truck: {t.registrationNumber} ({t.currentLocation})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setReturnLoadsOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                returnLoadsOnly
                  ? 'border-orange-500 bg-orange-500/15 text-orange-300'
                  : 'border-slate-700 bg-[#070D1A] text-slate-300 hover:border-slate-600'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Return Loads Only
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPostModal(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Post Cargo Load
          </button>
        </div>

        <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          Rule-based intelligent matching evaluates return-corridor alignment, truck type, capacity fit, and pickup date.
        </p>
      </div>

      {/* Matched Load Cards */}
      {matchedListings.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-10 text-center">
          <p className="text-sm font-medium text-white">No open cargo loads match your filter</p>
          <p className="mt-1 text-xs text-slate-400">Clear filters or post a new cargo requirement to test matching.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {matchedListings.map(({ listing, truck, score, isReturnLoad, reasons }) => (
            <div
              key={listing.id}
              className="rounded-xl border border-slate-800 bg-[#0B1426] p-5 flex flex-col justify-between hover:border-orange-500/40 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-400">
                      {listing.companyName} · Pickup {listing.pickupDate}
                      {isReturnLoad ? ' · Return Corridor' : ''}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {listing.pickupLocation} → {listing.deliveryLocation}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-lg font-bold font-mono tabular-nums text-orange-400">
                      {score}% Match
                    </p>
                    <p className="text-sm font-semibold font-mono tabular-nums text-white">
                      {formatInr(listing.offeredPriceInr)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300 border-y border-slate-800/80 py-2.5">
                  <span>Cargo: {listing.cargoType}</span>
                  <span className="font-mono tabular-nums">Weight: {listing.weightTons}T</span>
                  <span>Required: {listing.requiredTruckType}</span>
                </div>

                <div className="mt-3 space-y-1">
                  <p className="text-[11px] font-medium text-slate-400">Why FleetMind recommends this load:</p>
                  {reasons.map((r) => (
                    <p key={r} className="text-xs text-slate-300 leading-relaxed">
                      • {r}
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => void reportCargoListing(listing.id, 'Flagged for rate/route verification')}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report Listing
                </button>

                {truck ? (
                  <button
                    type="button"
                    onClick={() => setBookingListing({ listing, truck, score })}
                    className="rounded-lg bg-orange-500 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-600 transition-colors"
                  >
                    Request Booking ({truck.registrationNumber})
                  </button>
                ) : (
                  <span className="text-xs text-slate-400">Add a truck to request booking</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Booking Requests Workflow */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
        <h3 className="text-base font-semibold text-white mb-3">Booking Requests & Confirmations</h3>
        {bookings.length === 0 ? (
          <p className="text-xs text-slate-400">No active booking requests yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Listing ID</th>
                  <th className="py-2 pr-3 font-medium">Truck</th>
                  <th className="py-2 pr-3 font-medium">Match</th>
                  <th className="py-2 pr-3 font-medium">Offered Price</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">{b.listingId}</td>
                    <td className="py-2.5 pr-3 font-mono text-white">{b.truckRegistration || b.truckId}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-orange-400">{b.matchScore}%</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-white">{formatInr(b.offeredPriceInr)}</td>
                    <td className="py-2.5 pr-3 capitalize text-slate-300">{b.status}</td>
                    <td className="py-2.5 text-right space-x-2">
                      {b.status === 'requested' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void updateBookingStatus(b.id, 'confirmed')}
                            className="rounded-md bg-emerald-600/20 border border-emerald-500/40 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => void updateBookingStatus(b.id, 'cancelled')}
                            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-rose-300"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {b.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => void updateBookingStatus(b.id, 'completed')}
                          className="rounded-md bg-orange-500/20 border border-orange-500/40 px-2.5 py-1 text-xs font-medium text-orange-300"
                        >
                          Mark Completed
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Post Cargo Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handlePostCargo} className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Post Cargo Requirement</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="crg-pickup" className="block text-xs font-medium text-slate-300 mb-1">
                  Pickup Location
                </label>
                <input
                  id="crg-pickup"
                  type="text"
                  required
                  value={postForm.pickupLocation}
                  onChange={(e) => setPostForm((p) => ({ ...p, pickupLocation: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="crg-drop" className="block text-xs font-medium text-slate-300 mb-1">
                  Delivery Location
                </label>
                <input
                  id="crg-drop"
                  type="text"
                  required
                  value={postForm.deliveryLocation}
                  onChange={(e) => setPostForm((p) => ({ ...p, deliveryLocation: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="crg-type" className="block text-xs font-medium text-slate-300 mb-1">
                  Cargo Type
                </label>
                <input
                  id="crg-type"
                  type="text"
                  required
                  value={postForm.cargoType}
                  onChange={(e) => setPostForm((p) => ({ ...p, cargoType: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="crg-weight" className="block text-xs font-medium text-slate-300 mb-1">
                  Weight (Tons)
                </label>
                <input
                  id="crg-weight"
                  type="number"
                  min="1"
                  max="200"
                  required
                  value={postForm.weightTons}
                  onChange={(e) => setPostForm((p) => ({ ...p, weightTons: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="crg-req" className="block text-xs font-medium text-slate-300 mb-1">
                  Required Truck Type
                </label>
                <select
                  id="crg-req"
                  value={postForm.requiredTruckType}
                  onChange={(e) => setPostForm((p) => ({ ...p, requiredTruckType: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                >
                  <option value="32ft MXL Container">32ft MXL Container</option>
                  <option value="20ft Closed Container">20ft Closed Container</option>
                  <option value="Open Body 24T">Open Body 24T</option>
                  <option value="Reefer 15T">Reefer 15T</option>
                </select>
              </div>
              <div>
                <label htmlFor="crg-date" className="block text-xs font-medium text-slate-300 mb-1">
                  Pickup Date
                </label>
                <input
                  id="crg-date"
                  type="date"
                  required
                  value={postForm.pickupDate}
                  onChange={(e) => setPostForm((p) => ({ ...p, pickupDate: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label htmlFor="crg-price" className="block text-xs font-medium text-slate-300 mb-1">
                  Offered Price (₹)
                </label>
                <input
                  id="crg-price"
                  type="number"
                  min="500"
                  required
                  value={postForm.offeredPriceInr}
                  onChange={(e) => setPostForm((p) => ({ ...p, offeredPriceInr: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>
            {postError && <p className="text-xs text-rose-400">{postError}</p>}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                Publish Load
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Booking Request Confirmation Modal */}
      {bookingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleConfirmBookingRequest} className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Submit Booking Request</h3>
            <p className="text-xs text-slate-300">
              {bookingListing.listing.pickupLocation} → {bookingListing.listing.deliveryLocation} ({bookingListing.listing.cargoType}, {bookingListing.listing.weightTons}T) using{' '}
              <strong className="text-orange-400">{bookingListing.truck.registrationNumber}</strong> ({bookingListing.score}% match).
            </p>
            <div>
              <label htmlFor="bkg-notes" className="block text-xs font-medium text-slate-300 mb-1">
                Dispatch Notes for Cargo Provider
              </label>
              <textarea
                id="bkg-notes"
                rows={3}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="Reporting time, driver contact readiness, or container seal info..."
                className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setBookingListing(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-600"
              >
                Confirm Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
