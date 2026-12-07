import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  Package,
  ShieldCheck,
  Truck as TruckIcon,
  UserCheck,
  X,
} from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import type { Driver, TransporterDirectoryEntry } from '../../types/fleet';

interface AdminEntitiesSectionProps {
  mode: 'transporters' | 'truck_owners' | 'drivers' | 'cargo_providers';
}

export const AdminEntitiesSection: React.FC<AdminEntitiesSectionProps> = ({ mode }) => {
  const {
    allUsers,
    transporters,
    trucks,
    drivers,
    trips,
    bookings,
    cargoListings,
    allSubscriptions,
    adminVerifyTransporter,
    adminVerifyUser,
    adminToggleUserSuspension,
    adminVerifyDriverLicense,
    adminToggleDriverReport,
    adminLogPiiAccess,
    adminResolveListingReport,
  } = useFleet();

  const [selectedTransporter, setSelectedTransporter] = useState<TransporterDirectoryEntry | null>(null);
  const [inspectDriver, setInspectDriver] = useState<Driver | null>(null);
  const [driverReportReason, setDriverReportReason] = useState('');

  const truckOwners = useMemo(() => allUsers.filter((u) => u.role === 'truck_owner'), [allUsers]);
  const cargoProviders = useMemo(() => allUsers.filter((u) => u.role === 'cargo_provider'), [allUsers]);

  const ownerNameMap = useMemo(() => {
    const map = new Map<string, string>();
    allUsers.forEach((u) => map.set(u.uid, u.companyName || u.displayName));
    return map;
  }, [allUsers]);

  const truckRegMap = useMemo(() => {
    const map = new Map<string, string>();
    trucks.forEach((t) => map.set(t.id, t.registrationNumber));
    return map;
  }, [trucks]);

  const openDriverInspection = (drv: Driver) => {
    setInspectDriver(drv);
    void adminLogPiiAccess(
      'driver',
      drv.id,
      `Super Admin inspected restricted license & contact dossier for driver ${drv.id}`
    );
  };

  if (mode === 'transporters') {
    const tFleet = selectedTransporter
      ? trucks.filter((t) => t.ownerId === selectedTransporter.ownerId)
      : [];
    const tDrivers = selectedTransporter
      ? drivers.filter((d) => d.ownerId === selectedTransporter.ownerId)
      : [];
    const tTrips = selectedTransporter
      ? trips.filter((tr) => tr.ownerId === selectedTransporter.ownerId)
      : [];
    const tBookings = selectedTransporter
      ? bookings.filter((b) => b.truckOwnerId === selectedTransporter.ownerId)
      : [];
    const tUser = selectedTransporter
      ? allUsers.find((u) => u.uid === selectedTransporter.ownerId)
      : undefined;
    const tSub = selectedTransporter
      ? allSubscriptions.find((s) => s.userId === selectedTransporter.ownerId)
      : undefined;

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Transporter Management</h2>
            <p className="text-xs text-slate-400">
              Audit registered fleet companies, inspect fleet sizes, verify KYC, and review active operations.
            </p>
          </div>
          <span className="text-xs font-mono text-orange-400">{transporters.length} Transporters</span>
        </div>

        {transporters.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-10 text-center text-xs text-slate-400">
            No registered transporters yet. New transporter sign-ups will appear here automatically.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {transporters.map((trp) => {
            const regCount = trucks.filter((t) => t.ownerId === trp.ownerId).length;
            const drvCount = drivers.filter((d) => d.ownerId === trp.ownerId).length;
            const actTrips = trips.filter(
              (t) => t.ownerId === trp.ownerId && t.status !== 'delivered' && t.status !== 'cancelled'
            ).length;
            return (
              <div
                key={trp.id}
                className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-5 h-5 text-orange-400 shrink-0" />
                      <div>
                        <h3 className="text-sm font-bold text-white">{trp.companyName}</h3>
                        <p className="text-[11px] text-slate-400">
                          {trp.city}
                          {trp.state ? `, ${trp.state}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        trp.verified
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {trp.verified ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{trp.serviceCorridors || 'Pan-India Corridors'}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                    <div className="rounded-lg bg-[#050914] p-2 border border-slate-800/80">
                      <span className="text-[10px] text-slate-500 block">Fleet Size</span>
                      <span className="font-mono font-bold text-white">{Math.max(trp.fleetSize, regCount)}</span>
                    </div>
                    <div className="rounded-lg bg-[#050914] p-2 border border-slate-800/80">
                      <span className="text-[10px] text-slate-500 block">Drivers</span>
                      <span className="font-mono font-bold text-white">{drvCount}</span>
                    </div>
                    <div className="rounded-lg bg-[#050914] p-2 border border-slate-800/80">
                      <span className="text-[10px] text-slate-500 block">Active Trips</span>
                      <span className="font-mono font-bold text-orange-400">{actTrips}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSelectedTransporter(trp)}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#050914] hover:border-orange-500/50 py-1.5 text-xs font-semibold text-white"
                  >
                    View Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => void adminVerifyTransporter(trp.id, !trp.verified)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      trp.verified
                        ? 'border border-amber-500/40 bg-amber-500/10 text-amber-300'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {trp.verified ? 'Revoke' : 'Verify'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {/* Detailed Transporter Profile Modal */}
        {selectedTransporter && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
            <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-[#0A1120] p-6 space-y-5 my-8">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">{selectedTransporter.companyName}</h3>
                  <p className="text-xs text-slate-400">
                    {selectedTransporter.city} · Owner UID: {selectedTransporter.ownerId} · Plan:{' '}
                    <span className="text-orange-400 uppercase font-mono">
                      {tSub?.planId || tUser?.subscriptionPlan || 'free'}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTransporter(null)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Close transporter profile"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-3">
                  <span className="text-slate-400 block">Registered Vehicles</span>
                  <span className="text-lg font-bold font-mono text-white">{tFleet.length}</span>
                </div>
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-3">
                  <span className="text-slate-400 block">Assigned Drivers</span>
                  <span className="text-lg font-bold font-mono text-white">{tDrivers.length}</span>
                </div>
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-3">
                  <span className="text-slate-400 block">Total Trips</span>
                  <span className="text-lg font-bold font-mono text-orange-400">{tTrips.length}</span>
                </div>
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-3">
                  <span className="text-slate-400 block">Bookings</span>
                  <span className="text-lg font-bold font-mono text-emerald-400">{tBookings.length}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-4 space-y-2">
                  <h4 className="font-semibold text-white">Vehicles</h4>
                  {tFleet.length === 0 ? (
                    <p className="text-slate-500">No individual vehicles uploaded yet.</p>
                  ) : (
                    tFleet.map((tk) => (
                      <div key={tk.id} className="flex justify-between text-slate-300">
                        <span className="font-mono">{tk.registrationNumber}</span>
                        <span className="text-slate-400">{tk.availabilityStatus}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="rounded-xl bg-[#050914] border border-slate-800 p-4 space-y-2">
                  <h4 className="font-semibold text-white">Assigned Drivers & Trips</h4>
                  {tDrivers.map((d) => (
                    <div key={d.id} className="flex justify-between text-slate-300">
                      <span>{d.name}</span>
                      <span className="text-slate-400">{d.availabilityStatus}</span>
                    </div>
                  ))}
                  {tTrips.slice(0, 3).map((tr) => (
                    <div key={tr.id} className="flex justify-between text-slate-400 border-t border-slate-800/80 pt-1">
                      <span>
                        {tr.origin} → {tr.destination}
                      </span>
                      <span className="text-orange-400 uppercase">{tr.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'truck_owners') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Truck Owner Management</h2>
            <p className="text-xs text-slate-400">
              Monitor independent vehicle owners, KYC verification, fleet assignments, and plan status.
            </p>
          </div>
          <span className="text-xs font-mono text-orange-400">{truckOwners.length} Truck Owners</span>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Owner & Enterprise</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4">Vehicles Owned</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {truckOwners.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No registered truck owners yet.
                  </td>
                </tr>
              ) : (
                truckOwners.map((owner) => {
                  const ownedCount = trucks.filter((t) => t.ownerId === owner.uid).length;
                  return (
                    <tr key={owner.uid}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{owner.displayName}</p>
                        <p className="text-[11px] text-slate-400">{owner.companyName || owner.email}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {owner.city || 'India'}
                        {owner.state ? `, ${owner.state}` : ''}
                      </td>
                      <td className="py-3 px-4 font-mono text-white">{ownedCount}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            owner.verified ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {owner.verified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono uppercase text-orange-400">{owner.subscriptionPlan}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void adminVerifyUser(owner.uid, owner.verified ? 'rejected' : 'verified')}
                          className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1 text-[11px] text-slate-200 hover:border-orange-500/50"
                        >
                          {owner.verified ? 'Revoke KYC' : 'Verify Owner'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void adminToggleUserSuspension(owner.uid, !owner.suspended)}
                          className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
                        >
                          {owner.suspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'drivers') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">Truck Driver Management & Safety Audit</h2>
            <p className="text-xs text-slate-400">
              Review driving licence verification, assigned vehicles, completed trips, and flagged driver incidents.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Sensitive PII masked — full inspection logged to Audit Trail</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Driver & ID</th>
                <th className="py-3 px-4">Masked Contact</th>
                <th className="py-3 px-4">Assigned Transporter / Truck</th>
                <th className="py-3 px-4">DL Verification</th>
                <th className="py-3 px-4">Availability & Trips</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4 text-right">Admin Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No registered truck drivers yet.
                  </td>
                </tr>
              ) : (
                drivers.map((drv) => {
                  const maskedPhone = drv.phone.length > 4 ? `••••••${drv.phone.slice(-4)}` : '••••';
                  return (
                    <tr key={drv.id} className="hover:bg-slate-900/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{drv.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{drv.id}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">{maskedPhone}</td>
                      <td className="py-3 px-4">
                        <p className="text-slate-200">{ownerNameMap.get(drv.ownerId) || drv.ownerId}</p>
                        <p className="text-[11px] font-mono text-orange-400">
                          {drv.assignedTruckId ? truckRegMap.get(drv.assignedTruckId) || drv.assignedTruckId : 'Unassigned'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            drv.licenseVerified ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {drv.licenseVerified ? 'DL Verified' : 'Pending Review'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-slate-200">{drv.availabilityStatus}</span>
                        <span className="block text-[11px] font-mono text-slate-400">{drv.totalTrips} trips</span>
                      </td>
                      <td className="py-3 px-4">
                        {drv.reported ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-300 uppercase">
                            <AlertTriangle className="w-3 h-3" /> Reported
                          </span>
                        ) : (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 uppercase">
                            Good Standing
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => openDriverInspection(drv)}
                          className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1 text-[11px] text-slate-200 hover:border-orange-500/50 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" /> Review Docs
                        </button>
                        <button
                          type="button"
                          onClick={() => void adminVerifyDriverLicense(drv.id, !drv.licenseVerified)}
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-300"
                        >
                          {drv.licenseVerified ? 'Unverify' : 'Verify DL'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Driver Document & PII Audit Modal */}
        {inspectDriver && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0A1120] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">Driver Compliance Dossier</h3>
                  <p className="text-[11px] text-amber-400">Audit event recorded for {inspectDriver.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectDriver(null)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Close driver dossier"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-xl bg-[#050914] border border-slate-800 p-4 text-xs space-y-2">
                <p>
                  <span className="text-slate-400">Driver Name:</span>{' '}
                  <strong className="text-white">{inspectDriver.name}</strong>
                </p>
                <p>
                  <span className="text-slate-400">Phone:</span>{' '}
                  <strong className="text-white font-mono">{inspectDriver.phone}</strong>
                </p>
                <p>
                  <span className="text-slate-400">Driving Licence #:</span>{' '}
                  <strong className="text-orange-400 font-mono">{inspectDriver.licenseNumber}</strong>
                </p>
                <p>
                  <span className="text-slate-400">DL Expiry Date:</span>{' '}
                  <strong className="text-white font-mono">{inspectDriver.licenseExpiry}</strong>
                </p>
              </div>
              <div className="space-y-2 text-xs">
                <label className="block">
                  <span className="text-slate-400 block mb-1">Safety / Compliance Flag Note</span>
                  <input
                    type="text"
                    value={driverReportReason}
                    onChange={(e) => setDriverReportReason(e.target.value)}
                    placeholder="Reason for flagging or clearing driver account..."
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminToggleDriverReport(
                        inspectDriver.id,
                        !inspectDriver.reported,
                        driverReportReason || 'Compliance review'
                      );
                      setInspectDriver(null);
                    }}
                    className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-red-300 font-semibold"
                  >
                    {inspectDriver.reported ? 'Clear Report Flag' : 'Flag Driver Account'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminVerifyDriverLicense(inspectDriver.id, true);
                      setInspectDriver(null);
                    }}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 font-semibold text-white"
                  >
                    Approve Driving Licence
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // cargo_providers
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Cargo Provider & Shipper Management</h2>
          <p className="text-xs text-slate-400">
            Verify business shippers, audit cargo postings, track shipment completions, and investigate flagged loads.
          </p>
        </div>
        <span className="text-xs font-mono text-orange-400">{cargoProviders.length} Cargo Providers</span>
      </div>

      {cargoProviders.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-10 text-center text-xs text-slate-400">
          No registered cargo providers yet. New shipper accounts will appear here automatically.
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cargoProviders.map((cp) => {
          const listings = cargoListings.filter((l) => l.providerId === cp.uid);
          const cpBookings = bookings.filter((b) => b.providerId === cp.uid);
          const completed = trips.filter((t) => t.providerId === cp.uid && t.status === 'delivered').length;
          const flagged = listings.filter((l) => l.status === 'reported');

          return (
            <div key={cp.uid} className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <Package className="w-5 h-5 text-orange-400" />
                  <div>
                    <h3 className="text-sm font-bold text-white">{cp.companyName || cp.displayName}</h3>
                    <p className="text-[11px] text-slate-400">
                      {cp.displayName} · {cp.city || 'India'} · {cp.email}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    cp.verified ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                  }`}
                >
                  {cp.verified ? 'Verified Business' : 'Pending KYC'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-[#050914] p-2.5 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Cargo Listings</span>
                  <span className="font-mono font-bold text-white">{listings.length}</span>
                </div>
                <div className="rounded-xl bg-[#050914] p-2.5 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Bookings</span>
                  <span className="font-mono font-bold text-orange-400">{cpBookings.length}</span>
                </div>
                <div className="rounded-xl bg-[#050914] p-2.5 border border-slate-800">
                  <span className="text-[10px] text-slate-500 block">Completed</span>
                  <span className="font-mono font-bold text-emerald-400">{completed}</span>
                </div>
              </div>

              {flagged.length > 0 && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs space-y-2">
                  <p className="font-semibold text-red-200">
                    {flagged.length} Reported Listing(s) Require Investigation
                  </p>
                  {flagged.map((fl) => (
                    <div key={fl.id} className="flex items-center justify-between gap-2">
                      <span className="text-red-300">
                        {fl.pickupLocation} → {fl.deliveryLocation} ({fl.reportedReason || 'Flagged'})
                      </span>
                      <button
                        type="button"
                        onClick={() => void adminResolveListingReport(fl.id, 'cancelled', 'Removed after investigation')}
                        className="rounded-md bg-red-600 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => void adminVerifyUser(cp.uid, cp.verified ? 'rejected' : 'verified')}
                  className="rounded-lg border border-slate-700 bg-[#050914] px-3 py-1.5 text-xs font-semibold text-white hover:border-orange-500/50"
                >
                  {cp.verified ? 'Revoke Business KYC' : 'Verify Cargo Provider'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
};
