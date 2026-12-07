import React from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { formatInr } from '../utils/analytics';

export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    allUsers,
    transporters,
    trucks,
    trips,
    bookings,
    cargoListings,
    payments,
    tickets,
    auditLogs,
    adminVerifyTransporter,
    adminVerifyTruck,
    adminToggleUserSuspension,
    adminResolveListingReport,
    adminUpdateTicketStatus,
  } = useFleet();

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-8 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Restricted Administrator Console</h2>
        <p className="text-xs text-red-200 max-w-md mx-auto">
          Access to platform moderation, user verification, and audit logs is restricted exclusively to verified FleetMind administrators.
        </p>
      </div>
    );
  }

  const reportedListings = cargoListings.filter((l) => l.status === 'reported');
  const subscriptionRevenue = payments
    .filter((p) => p.status === 'sandbox_verified')
    .reduce((sum, p) => sum + Number(p.amountInr || 0), 0);

  const stats = [
    { label: 'Total Users', value: allUsers.length },
    { label: 'Transporters', value: transporters.length },
    { label: 'Registered Trucks', value: trucks.length },
    { label: 'Active Trips', value: trips.filter((t) => t.status !== 'delivered' && t.status !== 'cancelled').length },
    { label: 'Marketplace Bookings', value: bookings.length },
    { label: 'Sandbox Sub Revenue', value: formatInr(subscriptionRevenue) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-orange-400" />
            CEO &amp; Platform Administration Console
          </h2>
          <p className="text-xs text-slate-400">
            Verify fleet operators, moderate flagged cargo listings, resolve support tickets, and audit platform actions.
          </p>
        </div>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border border-slate-800 bg-[#0B1426] p-4">
            <span className="text-xs text-slate-400 block">{s.label}</span>
            <p className="mt-2 text-xl font-bold font-mono tabular-nums text-white">{s.value}</p>
          </div>
        ))}
      </div>

      {/* User Management & Transporter/Truck Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-400" />
            Registered Users ({allUsers.length})
          </h3>
          <div className="mt-3 space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {allUsers.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No registered users yet.</p>
            ) : (
              allUsers.map((u) => (
                <div
                  key={u.uid}
                  className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{u.displayName}</p>
                    <p className="text-slate-400">
                      {u.email} · <span className="capitalize text-orange-400">{u.role.replace('_', ' ')}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void adminToggleUserSuspension(u.uid, !u.suspended)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                      u.suspended
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-red-500/15 text-red-300 border border-red-500/40'
                    }`}
                  >
                    <Ban className="w-3 h-3" />
                    {u.suspended ? 'Restore' : 'Suspend'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Transporter &amp; Truck Verification
          </h3>
          <div className="mt-3 space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {transporters.length === 0 && trucks.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No transporters or trucks awaiting verification.
              </p>
            ) : (
              <>
                {transporters.map((tr) => (
                  <div
                    key={tr.id}
                    className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{tr.companyName}</p>
                      <p className="text-slate-400">{tr.city} · {tr.fleetSize} trucks</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void adminVerifyTransporter(tr.id, !tr.verified)}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        tr.verified
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                          : 'bg-orange-500 text-white'
                      }`}
                    >
                      {tr.verified ? 'Verified' : 'Verify Carrier'}
                    </button>
                  </div>
                ))}
                {trucks.map((tk) => (
                  <div
                    key={tk.id}
                    className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-mono font-semibold text-white">{tk.registrationNumber}</p>
                      <p className="text-slate-400">{tk.truckType} · {tk.currentLocation}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void adminVerifyTruck(tk.id, !tk.verified)}
                      className={`rounded-md px-2.5 py-1 font-semibold ${
                        tk.verified
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40'
                          : 'bg-orange-500 text-white'
                      }`}
                    >
                      {tk.verified ? 'RC Verified' : 'Approve RC'}
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Flagged Listings & Support Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            Reported Marketplace Listings ({reportedListings.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {reportedListings.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No flagged listings pending review.</p>
            ) : (
              reportedListings.map((l) => (
                <div
                  key={l.id}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {l.pickupLocation} → {l.deliveryLocation} ({l.companyName})
                    </p>
                    <p className="text-amber-200 mt-0.5">Reason: {l.reportedReason || 'Flagged for inspection'}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void adminResolveListingReport(l.id, 'open')}
                      className="rounded-md bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      onClick={() => void adminResolveListingReport(l.id, 'cancelled')}
                      className="rounded-md bg-red-600 px-2.5 py-1 text-white font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-orange-400" />
            Support &amp; Complaint Tickets ({tickets.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {tickets.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No support or complaint tickets yet.</p>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border border-slate-800 bg-[#070D1A] p-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{t.subject}</p>
                    <p className="text-slate-400">{t.description}</p>
                  </div>
                  <select
                    aria-label={`Ticket status for ${t.subject}`}
                    value={t.status}
                    onChange={(e) =>
                      void adminUpdateTicketStatus(t.id, e.target.value as 'open' | 'under_review' | 'resolved')
                    }
                    className="rounded-md border border-slate-700 bg-[#0B1426] px-2 py-1 text-white"
                  >
                    <option value="open">Open</option>
                    <option value="under_review">Under Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
        <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
          Security &amp; Moderation Audit Logs
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Action</th>
                <th className="py-2 pr-3 font-medium">Target</th>
                <th className="py-2 pr-3 font-medium">Details</th>
                <th className="py-2 text-right font-medium">Actor UID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono text-orange-400">{log.action}</td>
                    <td className="py-2 pr-3 font-mono text-slate-300">
                      {log.targetType}:{log.targetId}
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{log.details}</td>
                    <td className="py-2 text-right font-mono text-slate-400">{log.actorUid}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
