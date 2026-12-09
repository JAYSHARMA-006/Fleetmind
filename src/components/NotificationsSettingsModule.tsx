import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, MailWarning, Save, ShieldCheck, Smartphone } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { PWAInstallButton } from './PWAInstallButton';

interface NotificationsSettingsModuleProps {
  initialTab?: 'notifications' | 'settings';
}

export const NotificationsSettingsModule: React.FC<NotificationsSettingsModuleProps> = ({
  initialTab = 'notifications',
}) => {
  const {
    profile,
    firebaseUser,
    emailVerified,
    isDemoMode,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    updateAccountProfile,
    resendVerification,
    refreshEmailVerification,
  } = useFleet();

  const [tab, setTab] = useState<'notifications' | 'settings'>(initialTab);
  const [form, setForm] = useState({
    displayName: profile?.displayName || '',
    companyName: profile?.companyName || '',
    phone: profile?.phone || '',
    city: profile?.city || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (profile) {
      setForm({
        displayName: profile.displayName || '',
        companyName: profile.companyName || '',
        phone: profile.phone || '',
        city: profile.city || '',
      });
    }
  }, [profile]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateAccountProfile(form);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            {tab === 'notifications' ? 'Notification Centre' : 'Account & Workspace Settings'}
          </h2>
          <p className="text-xs text-slate-400">
            Stay ahead of load matches, expiry alerts, trip updates, and profile preferences.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1426] p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('notifications')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              tab === 'notifications' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Notifications ({unreadCount} unread)
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              tab === 'settings' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Settings
          </button>
        </div>
      </div>

      {tab === 'notifications' ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-white">Operational Alerts</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-400 hover:text-orange-300"
              >
                <CheckCheck className="w-4 h-4" />
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 flex flex-wrap items-start justify-between gap-3 ${
                    n.read
                      ? 'border-slate-800 bg-[#070D1A]/70'
                      : 'border-orange-500/40 bg-orange-500/5'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Bell className={`w-4 h-4 mt-0.5 shrink-0 ${n.read ? 'text-slate-500' : 'text-orange-400'}`} />
                    <div>
                      <p className="text-xs font-semibold text-white">{n.title}</p>
                      <p className="mt-1 text-xs text-slate-300">{n.message}</p>
                      <p className="mt-1 text-[11px] text-slate-500 uppercase tracking-wide">
                        {n.type.replace('_', ' ')}
                      </p>
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] text-slate-200 hover:border-orange-500"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
            <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
              Profile &amp; Organization Details
            </h3>

            {!isDemoMode && firebaseUser && !emailVerified && (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <MailWarning className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Your email address is not yet verified. Verify to sync full cloud records.</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void refreshEmailVerification()}
                    className="rounded-md bg-amber-500 hover:bg-amber-600 px-3 py-1 font-semibold text-slate-950"
                  >
                    I&apos;ve Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => void resendVerification()}
                    className="rounded-md border border-amber-500/40 hover:bg-amber-500/20 px-3 py-1 font-medium text-amber-100"
                  >
                    Resend Verification
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Full Name</span>
                  <input
                    type="text"
                    value={form.displayName}
                    onChange={(e) => setForm((s) => ({ ...s, displayName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                    required
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Company / Fleet Name</span>
                  <input
                    type="text"
                    value={form.companyName}
                    onChange={(e) => setForm((s) => ({ ...s, companyName: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-300 font-medium">Phone Number</span>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Primary Hub City</span>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((s) => ({ ...s, city: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                  />
                </label>
              </div>
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 px-4 py-2 font-semibold text-white"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5 text-xs space-y-3">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Account Role &amp; Access
              </div>
              <p className="text-slate-300">
                Active Role:{' '}
                <strong className="capitalize text-orange-400">{profile?.role.replace('_', ' ')}</strong>
              </p>
              <p className="text-slate-400">
                Email: <span className="text-slate-200">{profile?.email}</span>
              </p>
              <p className="text-slate-400">
                Mode: <span className="text-slate-200">{isDemoMode ? 'Interactive Demo Mode' : 'Cloud Synced'}</span>
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1426] p-5 text-xs space-y-3">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Smartphone className="w-4 h-4 text-orange-400" />
                Mobile &amp; Offline App (PWA)
              </div>
              <p className="text-slate-400">
                Install FleetMind on Android, iOS, or Desktop for quick dispatch checks and driver trip updates on the highway.
              </p>
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
