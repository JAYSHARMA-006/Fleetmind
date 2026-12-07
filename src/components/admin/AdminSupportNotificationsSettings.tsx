import React, { useEffect, useState } from 'react';
import {
  Bell,
  Database,
  KeyRound,
  Lock,
  Mail,
  MessageSquareWarning,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { ADMIN_EMAIL } from '../../lib/firebase';
import type { AppNotificationType, SupportTicket, UserRole } from '../../types/fleet';
import { ConfirmActionModal } from './ConfirmActionModal';

interface AdminSupportNotificationsSettingsProps {
  mode: 'support' | 'notifications' | 'settings';
}

export const AdminSupportNotificationsSettings: React.FC<AdminSupportNotificationsSettingsProps> = ({
  mode,
}) => {
  const {
    tickets,
    notifications,
    allUsers,
    platformConfig,
    isAdminSandbox,
    admin2faEnabled,
    adminSessionsList,
    setupAdmin2fa,
    verifyAdmin2fa,
    disableAdmin2fa,
    fetchAdminSessions,
    revokeAdminSession,
    requestPasswordReset,
    adminUpdateTicketDetails,
    adminBroadcastNotification,
    adminUpdatePlatformConfig,
    adminResetPlatformDatabase,
  } = useFleet();

  // Support state
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'under_review' | 'resolved' | 'fraud_report'>('all');
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [ticketForm, setTicketForm] = useState({
    status: 'under_review' as SupportTicket['status'],
    internalNotes: '',
    adminResponse: '',
    assignedTo: 'Compliance Desk',
  });

  // Bulk notification state
  const [notifForm, setNotifForm] = useState({
    title: '',
    message: '',
    type: 'announcement' as AppNotificationType,
    targetRole: 'all' as 'all' | UserRole,
  });
  const [confirmBroadcast, setConfirmBroadcast] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  // Settings / 2FA / Config state
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpInput, setTotpInput] = useState('');
  const [totpError, setTotpError] = useState<string | null>(null);
  const [configForm, setConfigForm] = useState({
    require2faForAdmins: platformConfig.require2faForAdmins,
    maintenanceMode: platformConfig.maintenanceMode,
    maxFreeTrucks: platformConfig.maxFreeTrucks,
    autoVerifyDocuments: platformConfig.autoVerifyDocuments,
    supportEmail: platformConfig.supportEmail,
  });
  const [notifSettings, setNotifSettings] = useState({
    fraudAlertsEmail: true,
    refundDigest: true,
    dailyExecutiveBrief: true,
  });

  useEffect(() => {
    setConfigForm({
      require2faForAdmins: platformConfig.require2faForAdmins,
      maintenanceMode: platformConfig.maintenanceMode,
      maxFreeTrucks: platformConfig.maxFreeTrucks,
      autoVerifyDocuments: platformConfig.autoVerifyDocuments,
      supportEmail: platformConfig.supportEmail,
    });
  }, [platformConfig]);

  useEffect(() => {
    if (mode === 'settings') {
      void fetchAdminSessions();
    }
  }, [mode, fetchAdminSessions]);

  if (mode === 'support') {
    const visibleTickets = tickets.filter((t) => {
      if (ticketFilter === 'all') return true;
      if (ticketFilter === 'fraud_report') return t.category === 'fraud_report';
      return t.status === ticketFilter;
    });

    const openEditor = (t: SupportTicket) => {
      setActiveTicket(t);
      setTicketForm({
        status: t.status,
        internalNotes: t.internalNotes || '',
        adminResponse: t.adminResponse || '',
        assignedTo: t.assignedTo || 'Compliance Desk',
      });
    };

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">Complaints, Safety & Fraud Support Center</h2>
              <p className="text-xs text-slate-400">
                Assign priority cases, add confidential internal notes, respond to users, and resolve escalations.
              </p>
            </div>
            <span className="text-xs font-mono text-orange-400">{tickets.length} Total Tickets</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All Tickets' },
              { id: 'open', label: 'Open' },
              { id: 'under_review', label: 'Under Review' },
              { id: 'resolved', label: 'Resolved' },
              { id: 'fraud_report', label: 'Fraud & Reported Accounts' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTicketFilter(tab.id as typeof ticketFilter)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  ticketFilter === tab.id
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-800 bg-[#050914] text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-3">
            {visibleTickets.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-8 text-center text-xs text-slate-400">
                No tickets match the selected filter.
              </div>
            ) : (
              visibleTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => openEditor(t)}
                  className={`cursor-pointer rounded-2xl border p-4 space-y-2 transition-colors ${
                    activeTicket?.id === t.id
                      ? 'border-orange-500 bg-[#101A30]'
                      : 'border-slate-800 bg-[#0A1120] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white flex items-center gap-2">
                        <MessageSquareWarning className="w-4 h-4 text-orange-400 shrink-0" />
                        {t.subject}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        User: {t.userId} · Category: {t.category.replace('_', ' ')}
                      </p>
                    </div>
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-orange-300">
                      {t.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">{t.description}</p>
                  {t.internalNotes && (
                    <p className="text-[11px] text-amber-300/90 bg-amber-500/10 rounded-lg px-2.5 py-1">
                      Internal Note: {t.internalNotes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">
              {activeTicket ? `Resolve Case: ${activeTicket.id}` : 'Select a Ticket to Manage'}
            </h3>
            {activeTicket ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await adminUpdateTicketDetails(activeTicket.id, ticketForm);
                  setActiveTicket(null);
                }}
                className="space-y-3 text-xs"
              >
                <label className="block">
                  <span className="text-slate-400 block mb-1">Status</span>
                  <select
                    value={ticketForm.status}
                    onChange={(e) => setTicketForm((p) => ({ ...p, status: e.target.value as SupportTicket['status'] }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  >
                    <option value="open">Open</option>
                    <option value="under_review">Under Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-400 block mb-1">Assigned Team / Owner</span>
                  <input
                    type="text"
                    value={ticketForm.assignedTo}
                    onChange={(e) => setTicketForm((p) => ({ ...p, assignedTo: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400 block mb-1">Internal Admin Notes</span>
                  <textarea
                    rows={2}
                    value={ticketForm.internalNotes}
                    onChange={(e) => setTicketForm((p) => ({ ...p, internalNotes: e.target.value }))}
                    placeholder="Confidential verification or escalation notes..."
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-400 block mb-1">Official Response to User</span>
                  <textarea
                    rows={2}
                    value={ticketForm.adminResponse}
                    onChange={(e) => setTicketForm((p) => ({ ...p, adminResponse: e.target.value }))}
                    placeholder="Resolution summary sent to reporter..."
                    className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2 font-semibold text-white"
                >
                  Save & Update Ticket
                </button>
              </form>
            ) : (
              <p className="text-xs text-slate-400">
                Click any complaint or fraud report card on the left to assign status, record notes, and close the case.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'notifications') {
    const recipientCount = allUsers.filter(
      (u) => notifForm.targetRole === 'all' || u.role === notifForm.targetRole
    ).length;

    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5">
          <h2 className="text-lg font-bold text-white">Notification Control Center</h2>
          <p className="text-xs text-slate-400">
            Broadcast targeted platform updates, maintenance windows, feature launches, and billing alerts.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!notifForm.title.trim() || !notifForm.message.trim()) return;
              setConfirmBroadcast(true);
            }}
            className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-orange-400" /> Compose Bulk Broadcast
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-slate-400 block mb-1">Notification Type</span>
                <select
                  value={notifForm.type}
                  onChange={(e) => setNotifForm((p) => ({ ...p, type: e.target.value as AppNotificationType }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                >
                  <option value="announcement">General Announcement</option>
                  <option value="maintenance">Maintenance Alert</option>
                  <option value="feature">New Feature Announcement</option>
                  <option value="subscription">Subscription Update</option>
                  <option value="platform_update">Platform Update</option>
                </select>
              </label>

              <label className="block">
                <span className="text-slate-400 block mb-1">Target Audience</span>
                <select
                  value={notifForm.targetRole}
                  onChange={(e) => setNotifForm((p) => ({ ...p, targetRole: e.target.value as 'all' | UserRole }))}
                  className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
                >
                  <option value="all">All Users ({allUsers.length})</option>
                  <option value="transporter">Transporters Only</option>
                  <option value="truck_owner">Truck Owners Only</option>
                  <option value="driver">Truck Drivers Only</option>
                  <option value="cargo_provider">Cargo Providers Only</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-slate-400 block mb-1">Announcement Title</span>
              <input
                type="text"
                required
                value={notifForm.title}
                onChange={(e) => setNotifForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., GST E-Way Bill Integration Now Live"
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
              />
            </label>

            <label className="block">
              <span className="text-slate-400 block mb-1">Broadcast Message</span>
              <textarea
                rows={3}
                required
                value={notifForm.message}
                onChange={(e) => setNotifForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Write a concise platform announcement..."
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2.5 font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              Send to {recipientCount} Account(s)
            </button>
          </form>

          <div className="lg:col-span-6 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Recent Platform Dispatches</h3>
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 text-xs">
              {notifications.length === 0 ? (
                <p className="py-8 text-center text-slate-400">
                  No notifications sent or received yet.
                </p>
              ) : (
                notifications.slice(0, 12).map((n) => (
                  <div key={n.id} className="rounded-xl border border-slate-800 bg-[#050914] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{n.title}</span>
                      <span className="rounded-md bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-orange-300">
                        {n.type.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-1">{n.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <ConfirmActionModal
          open={confirmBroadcast}
          title="Confirm Bulk Notification Broadcast"
          description={`Send "${notifForm.title}" to ${recipientCount} ${
            notifForm.targetRole === 'all' ? 'total platform users' : notifForm.targetRole.replace('_', ' ') + ' users'
          }?`}
          confirmLabel="Send Broadcast Now"
          tone="primary"
          onCancel={() => setConfirmBroadcast(false)}
          onConfirm={async () => {
            await adminBroadcastNotification(notifForm);
            setNotifForm((p) => ({ ...p, title: '', message: '' }));
            setConfirmBroadcast(false);
          }}
        />
      </div>
    );
  }

  // settings mode
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5">
        <h2 className="text-lg font-bold text-white">Admin Security, 2FA & Platform Configuration</h2>
        <p className="text-xs text-slate-400">
          Manage Super Admin profile, password reset, TOTP Two-Factor Authentication, role permissions, global configuration, and active sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Admin Profile & Password */}
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-orange-400" /> Admin Profile & Password Control
          </h3>
          <div className="rounded-xl bg-[#050914] border border-slate-800 p-4 space-y-1.5">
            <p className="text-slate-400">
              Primary Super Admin: <strong className="text-white">{ADMIN_EMAIL}</strong>
            </p>
            <p className="text-slate-400">
              Access Scope: <strong className="text-orange-400">Full Executive & Audit Governance</strong>
            </p>
            <p className="text-slate-400">
              Mode: <strong className="text-slate-200">{isAdminSandbox ? 'CEO Sandbox Preview' : 'Live Firebase Admin Session'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => void requestPasswordReset(ADMIN_EMAIL)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#050914] hover:border-orange-500/50 px-3.5 py-2 font-semibold text-white"
          >
            <Mail className="w-3.5 h-3.5 text-orange-400" />
            Send Password Reset Email to {ADMIN_EMAIL}
          </button>
        </div>

        {/* Two-Factor Authentication (TOTP) */}
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-orange-400" /> Two-Factor Authentication (TOTP)
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                admin2faEnabled ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {admin2faEnabled ? '2FA Enabled' : '2FA Inactive'}
            </span>
          </div>

          {totpError && <p className="text-red-400">{totpError}</p>}

          {!admin2faEnabled && !totpSetup && (
            <button
              type="button"
              onClick={async () => {
                setTotpError(null);
                try {
                  const res = await setupAdmin2fa();
                  setTotpSetup(res);
                } catch (err: unknown) {
                  setTotpError(err instanceof Error ? err.message : 'Unable to initiate 2FA setup.');
                }
              }}
              className="rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2 font-semibold text-white"
            >
              Enable Authenticator 2FA
            </button>
          )}

          {totpSetup && !admin2faEnabled && (
            <div className="rounded-xl bg-[#050914] border border-slate-800 p-4 space-y-3">
              <p className="text-slate-300">
                Add this Base32 key to Google Authenticator or Authy:
              </p>
              <code className="block rounded-lg bg-[#0A1120] border border-slate-700 px-3 py-2 font-mono text-orange-400 select-all">
                {totpSetup.secret}
              </code>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={totpInput}
                  onChange={(e) => setTotpInput(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="flex-1 rounded-lg border border-slate-700 bg-[#0A1120] px-3 py-2 font-mono text-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setTotpError(null);
                    try {
                      await verifyAdmin2fa(totpInput);
                      setTotpSetup(null);
                      setTotpInput('');
                    } catch (err: unknown) {
                      setTotpError(err instanceof Error ? err.message : 'Invalid code.');
                    }
                  }}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 font-semibold text-white"
                >
                  Verify & Activate
                </button>
              </div>
            </div>
          )}

          {admin2faEnabled && (
            <button
              type="button"
              onClick={() => void disableAdmin2fa()}
              className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 font-semibold text-red-300"
            >
              Disable Two-Factor Authentication
            </button>
          )}
        </div>
      </div>

      {/* Platform Configuration & Notification Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminUpdatePlatformConfig(configForm);
          }}
          className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4 text-xs"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-orange-400" /> Platform Configuration
          </h3>
          <label className="flex items-center justify-between rounded-xl bg-[#050914] border border-slate-800 px-3.5 py-2.5">
            <span className="text-slate-200">Require 2FA for All Super Admins</span>
            <input
              type="checkbox"
              checked={configForm.require2faForAdmins}
              onChange={(e) => setConfigForm((p) => ({ ...p, require2faForAdmins: e.target.checked }))}
              className="accent-orange-500"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl bg-[#050914] border border-slate-800 px-3.5 py-2.5">
            <span className="text-slate-200">Platform Maintenance Mode</span>
            <input
              type="checkbox"
              checked={configForm.maintenanceMode}
              onChange={(e) => setConfigForm((p) => ({ ...p, maintenanceMode: e.target.checked }))}
              className="accent-orange-500"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-slate-400 block mb-1">Free Plan Truck Cap</span>
              <input
                type="number"
                min={1}
                max={100}
                value={configForm.maxFreeTrucks}
                onChange={(e) => setConfigForm((p) => ({ ...p, maxFreeTrucks: Number(e.target.value) || 3 }))}
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white font-mono"
              />
            </label>
            <label className="block">
              <span className="text-slate-400 block mb-1">Operations Support Email</span>
              <input
                type="email"
                value={configForm.supportEmail}
                onChange={(e) => setConfigForm((p) => ({ ...p, supportEmail: e.target.value }))}
                className="w-full rounded-lg border border-slate-700 bg-[#050914] px-3 py-2 text-white"
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2 font-semibold text-white"
          >
            <Save className="w-3.5 h-3.5" /> Save Global Configuration
          </button>
        </form>

        {/* Role Permissions Matrix & Alert Preferences */}
        <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-orange-400" /> Role Permissions Matrix & Alert Rules
          </h3>
          <div className="rounded-xl bg-[#050914] border border-slate-800 p-3.5 space-y-2">
            <p className="flex justify-between">
              <span className="text-slate-300">Super Admin</span>
              <span className="text-emerald-400 font-semibold">Full Control + Audit + 2FA</span>
            </p>
            <p className="flex justify-between">
              <span className="text-slate-300">Transporter / Truck Owner</span>
              <span className="text-slate-400">Own Fleet, Drivers, Trips, Bookings</span>
            </p>
            <p className="flex justify-between">
              <span className="text-slate-300">Truck Driver</span>
              <span className="text-slate-400">Assigned Trips Only (Financials Isolated)</span>
            </p>
            <p className="flex justify-between">
              <span className="text-slate-300">Cargo Provider</span>
              <span className="text-slate-400">Own Cargo Postings & Shipments</span>
            </p>
          </div>

          <div className="space-y-2">
            {[
              { key: 'fraudAlertsEmail' as const, label: 'Instant Alerts for Reported Listings & Fraud' },
              { key: 'refundDigest' as const, label: 'Refund Queue Notifications' },
              { key: 'dailyExecutiveBrief' as const, label: 'Daily Executive KPI Summary' },
            ].map((pref) => (
              <label
                key={pref.key}
                className="flex items-center justify-between rounded-xl bg-[#050914] border border-slate-800 px-3.5 py-2"
              >
                <span className="text-slate-300">{pref.label}</span>
                <input
                  type="checkbox"
                  checked={notifSettings[pref.key]}
                  onChange={(e) => setNotifSettings((p) => ({ ...p, [pref.key]: e.target.checked }))}
                  className="accent-orange-500"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Active Admin Sessions */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold text-white">Active Super Admin Sessions</h3>
        <div className="space-y-2">
          {adminSessionsList.length === 0 ? (
            <p className="text-slate-400">No active server sessions recorded.</p>
          ) : (
            adminSessionsList.map((s) => (
              <div
                key={s.sessionId}
                className="rounded-xl bg-[#050914] border border-slate-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-white">
                    {s.email} {s.current ? '(Current Session)' : ''}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    ID: {s.sessionId} · 2FA: {s.twoFactorVerified ? 'Verified' : 'Pending'} · Expires:{' '}
                    {s.expiresAt.slice(0, 16)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void revokeAdminSession(s.sessionId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-[11px] font-semibold text-red-300"
                >
                  <Trash2 className="w-3 h-3" /> Revoke Session
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Database Reset & Fresh Launch Control */}
      <div className="rounded-2xl border border-red-500/30 bg-[#0A1120] p-5 space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-red-400" />
              Database Reset &amp; Fresh Launch Control
            </h3>
            <p className="text-slate-400 mt-1">
              Clear operational test records across transporters, truck owners, drivers, cargo providers, vehicles, trips, expenses, fuel logs, bookings, subscriptions, payments, tickets, and notifications while preserving schema, security rules, subscription plans, platform settings, and the CEO account ({ADMIN_EMAIL}).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setResetModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-2 rounded-lg border border-red-500/50 bg-red-600/20 hover:bg-red-600 px-4 py-2 font-semibold text-red-200 hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Platform Database
          </button>
        </div>
      </div>

      <ConfirmActionModal
        open={resetModalOpen}
        title="Reset FleetMind Platform Database"
        description={`This controlled CEO operation removes all operational user accounts, transporters, truck owners, drivers, cargo providers, vehicles, trips, expenses, fuel records, bookings, listings, payments, subscriptions, notifications, and prior test audit logs. Schema, security rules, subscription tiers, settings, and CEO account (${ADMIN_EMAIL}) remain intact.`}
        confirmLabel="Confirm Database Reset"
        tone="danger"
        expectedPhrase="RESET FLEETMIND DATA"
        onCancel={() => setResetModalOpen(false)}
        onConfirm={async () => {
          await adminResetPlatformDatabase('RESET FLEETMIND DATA');
          setResetModalOpen(false);
        }}
      />
    </div>
  );
};
