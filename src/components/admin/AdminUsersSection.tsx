import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, Edit3, Eye, Search, ShieldAlert, Trash2, UserCheck, UserX, X } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import type { PlanId, UserProfile, UserRole } from '../../types/fleet';
import { buildAdminUsersCsv } from '../../utils/adminAnalytics';
import { triggerCsvDownload } from '../../utils/csvDownload';
import { ConfirmActionModal } from './ConfirmActionModal';

type UserTab = 'all' | UserRole;

export const AdminUsersSection: React.FC = () => {
  const {
    allUsers,
    auditLogs,
    bookings,
    trips,
    adminVerifyUser,
    adminToggleUserSuspension,
    adminUpdateUser,
    adminDeleteUser,
    adminRecordExport,
  } = useFleet();

  const [tab, setTab] = useState<UserTab>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [verifyFilter, setVerifyFilter] = useState<'all' | 'verified' | 'pending' | 'rejected'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'plan'>('newest');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const [inspectUser, setInspectUser] = useState<UserProfile | null>(null);
  const [editUser, setEditUser] = useState<UserProfile | null>(null);
  const [editForm, setEditForm] = useState({
    displayName: '',
    phone: '',
    companyName: '',
    city: '',
    state: '',
    subscriptionPlan: 'free' as PlanId,
  });
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);

  const tabs: { id: UserTab; label: string }[] = [
    { id: 'all', label: 'All Users' },
    { id: 'transporter', label: 'Transporters' },
    { id: 'truck_owner', label: 'Truck Owners' },
    { id: 'driver', label: 'Truck Drivers' },
    { id: 'cargo_provider', label: 'Cargo Providers' },
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allUsers.filter((u) => {
      if (tab !== 'all' && u.role !== tab) return false;
      if (statusFilter === 'active' && u.suspended) return false;
      if (statusFilter === 'suspended' && !u.suspended) return false;
      const vStatus = u.verificationStatus || (u.verified ? 'verified' : 'pending');
      if (verifyFilter !== 'all' && vStatus !== verifyFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.companyName || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (sortBy === 'plan') return a.subscriptionPlan.localeCompare(b.subscriptionPlan);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [allUsers, tab, search, statusFilter, verifyFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openEditModal = (u: UserProfile) => {
    setEditUser(u);
    setEditForm({
      displayName: u.displayName,
      phone: u.phone || '',
      companyName: u.companyName || '',
      city: u.city || '',
      state: u.state || '',
      subscriptionPlan: u.subscriptionPlan,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    await adminUpdateUser(editUser.uid, editForm);
    setEditUser(null);
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">User Management Center</h2>
            <p className="text-xs text-slate-400">
              Monitor, verify, edit, suspend, or audit every registered stakeholder across India.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-orange-400">
              {filtered.length} matching account(s)
            </span>
            <button
              type="button"
              onClick={() => {
                const csv = buildAdminUsersCsv(filtered);
                triggerCsvDownload(`fleetmind-users-${new Date().toISOString().slice(0, 10)}.csv`, csv);
                void adminRecordExport('users_directory', filtered.length);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 text-[11px] font-semibold text-orange-300"
            >
              <Download className="w-3.5 h-3.5" />
              Export Users CSV
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-orange-500 text-white'
                  : 'border border-slate-800 bg-[#050914] text-slate-300 hover:border-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, ID, email, phone..."
              className="w-full rounded-lg border border-slate-700 bg-[#050914] pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter account status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setPage(1);
            }}
            className="rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Account Status: All</option>
            <option value="active">Active Only</option>
            <option value="suspended">Suspended Only</option>
          </select>
          <select
            aria-label="Filter verification status"
            value={verifyFilter}
            onChange={(e) => {
              setVerifyFilter(e.target.value as typeof verifyFilter);
              setPage(1);
            }}
            className="rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-xs text-slate-200"
          >
            <option value="all">Verification: All</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
          <select
            aria-label="Sort users"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-xs text-slate-200"
          >
            <option value="newest">Sort: Newest Registered</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="plan">Sort: Subscription Plan</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[980px]">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-3 px-4">User / Company</th>
              <th className="py-3 px-4">User ID & Contact</th>
              <th className="py-3 px-4">Account Type</th>
              <th className="py-3 px-4">Registered / Last Active</th>
              <th className="py-3 px-4">Status & KYC</th>
              <th className="py-3 px-4">Plan</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 text-xs">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  No matching user records found.
                </td>
              </tr>
            ) : (
              paged.map((u) => {
                const vStatus = u.verificationStatus || (u.verified ? 'verified' : 'pending');
                return (
                  <tr key={u.uid} className="hover:bg-slate-900/40">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-white">{u.displayName}</p>
                      <p className="text-[11px] text-slate-400">{u.companyName || u.city || 'India'}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-mono text-[11px] text-slate-300">{u.uid}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                      <p className="text-[11px] text-slate-500">{u.phone || '—'}</p>
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      {u.role === 'super_admin' ? (
                        <span className="rounded-md bg-orange-500/20 border border-orange-500/40 px-2 py-0.5 text-[10px] font-semibold text-orange-300">
                          {u.profileLabel || 'CEO – FleetMind'}
                        </span>
                      ) : (
                        <span className="capitalize">{u.role.replace('_', ' ')}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                      <p>Reg: {u.createdAt ? u.createdAt.slice(0, 10) : '—'}</p>
                      <p className="text-slate-500">Act: {u.lastActiveAt ? u.lastActiveAt.slice(0, 10) : '—'}</p>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.suspended
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {u.suspended ? 'Suspended' : 'Active'}
                      </span>
                      <span
                        className={`ml-1 inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          vStatus === 'verified'
                            ? 'bg-sky-500/15 text-sky-300'
                            : vStatus === 'rejected'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {vStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono uppercase text-orange-400 font-semibold">
                      {u.subscriptionPlan}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectUser(u)}
                          title="View Profile & Activity"
                          className="rounded-lg border border-slate-700 bg-[#050914] p-1.5 text-slate-300 hover:text-white"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          title="Edit Permitted Info"
                          className="rounded-lg border border-slate-700 bg-[#050914] p-1.5 text-slate-300 hover:text-orange-400"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {!u.verified ? (
                          <button
                            type="button"
                            onClick={() => void adminVerifyUser(u.uid, 'verified')}
                            title="Verify User"
                            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-1.5 text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void adminVerifyUser(u.uid, 'rejected')}
                            title="Reject Verification"
                            className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-1.5 text-amber-300 hover:bg-amber-500/20"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={u.role === 'super_admin'}
                          onClick={() => void adminToggleUserSuspension(u.uid, !u.suspended)}
                          title={
                            u.role === 'super_admin'
                              ? 'Primary CEO account cannot be suspended'
                              : u.suspended
                              ? 'Reactivate Account'
                              : 'Suspend Account'
                          }
                          className={`rounded-lg border p-1.5 disabled:opacity-35 disabled:cursor-not-allowed ${
                            u.suspended
                              ? 'border-emerald-500/40 text-emerald-300 bg-emerald-500/10'
                              : 'border-amber-500/40 text-amber-300 bg-amber-500/10'
                          }`}
                        >
                          {u.suspended ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={u.role === 'super_admin'}
                          onClick={() => setDeleteTarget(u)}
                          title={u.role === 'super_admin' ? 'Primary CEO account cannot be deleted' : 'Delete Account'}
                          className="rounded-lg border border-red-500/40 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20 disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          Page {safePage} of {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-700 bg-[#0A1120] px-3 py-1.5 disabled:opacity-40 hover:text-white"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-700 bg-[#0A1120] px-3 py-1.5 disabled:opacity-40 hover:text-white"
          >
            Next
          </button>
        </div>
      </div>

      {/* View Profile & Activity Modal */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0A1120] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">{inspectUser.displayName}</h3>
                <p className="text-xs text-slate-400">
                  {inspectUser.role.replace('_', ' ')} · {inspectUser.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectUser(null)}
                className="text-slate-400 hover:text-white"
                aria-label="Close user profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs rounded-xl bg-[#050914] p-4 border border-slate-800">
              <div>
                <span className="text-slate-500 block">Email</span>
                <span className="text-slate-200">{inspectUser.email}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Phone</span>
                <span className="text-slate-200">{inspectUser.phone || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Company</span>
                <span className="text-slate-200">{inspectUser.companyName || '—'}</span>
              </div>
              <div>
                <span className="text-slate-500 block">City / State</span>
                <span className="text-slate-200">
                  {inspectUser.city || '—'} {inspectUser.state ? `, ${inspectUser.state}` : ''}
                </span>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <h4 className="font-semibold text-white">Recent Account Activity</h4>
              <div className="rounded-xl bg-[#050914] border border-slate-800 p-3 space-y-1.5 max-h-44 overflow-y-auto">
                <p className="text-slate-300">
                  • Trips associated: {trips.filter((t) => t.ownerId === inspectUser.uid || t.providerId === inspectUser.uid || t.driverUid === inspectUser.uid).length}
                </p>
                <p className="text-slate-300">
                  • Bookings associated: {bookings.filter((b) => b.truckOwnerId === inspectUser.uid || b.providerId === inspectUser.uid).length}
                </p>
                {auditLogs
                  .filter((l) => l.targetId === inspectUser.uid)
                  .slice(0, 5)
                  .map((l) => (
                    <p key={l.id} className="text-slate-400">
                      • [{l.action}] {l.details}
                    </p>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Permitted Info Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0A1120] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit Account ({editUser.displayName})</h3>
              <button type="button" onClick={() => setEditUser(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-400 block mb-1">Full Name</span>
                <input
                  type="text"
                  required
                  value={editForm.displayName}
                  onChange={(e) => setEditForm((p) => ({ ...p, displayName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                />
              </label>
              <label className="block">
                <span className="text-slate-400 block mb-1">Company Name</span>
                <input
                  type="text"
                  value={editForm.companyName}
                  onChange={(e) => setEditForm((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-400 block mb-1">City</span>
                  <input
                    type="text"
                    value={editForm.city}
                    onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400 block mb-1">State</span>
                  <input
                    type="text"
                    value={editForm.state}
                    onChange={(e) => setEditForm((p) => ({ ...p, state: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-slate-400 block mb-1">Subscription Plan</span>
                <select
                  value={editForm.subscriptionPlan}
                  onChange={(e) => setEditForm((p) => ({ ...p, subscriptionPlan: e.target.value as PlanId }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                >
                  <option value="free">Free (₹0)</option>
                  <option value="starter">Starter (₹499/mo)</option>
                  <option value="growth">Growth (₹999/mo)</option>
                  <option value="business">Business (₹2,499/mo)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(deleteTarget)}
        title={`Delete Account: ${deleteTarget?.displayName || ''}`}
        description="Permanent deletion should only be performed when legally and operationally appropriate. This action will be permanently recorded in auditLogs."
        confirmLabel="Permanently Delete Account"
        tone="danger"
        requireReason
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async (reason) => {
          if (deleteTarget) {
            await adminDeleteUser(deleteTarget.uid, reason);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
