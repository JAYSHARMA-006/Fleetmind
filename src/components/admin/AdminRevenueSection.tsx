import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, CreditCard, Download, IndianRupee, RefreshCw, TrendingUp } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { SUBSCRIPTION_PLANS } from '../../data/seedData';
import type { PaymentRecord, SubscriptionState } from '../../types/fleet';
import {
  buildAdminRevenueCsv,
  computeRevenueAnalytics,
  isTimestampInAdminWindow,
  type AdminDatePreset,
} from '../../utils/adminAnalytics';
import { triggerCsvDownload } from '../../utils/csvDownload';
import { ConfirmActionModal } from './ConfirmActionModal';

export const AdminRevenueSection: React.FC = () => {
  const {
    allSubscriptions,
    payments,
    allUsers,
    adminUpdateSubscriptionStatus,
    adminHandlePaymentRefund,
    adminRecordExport,
  } = useFleet();

  const [datePreset, setDatePreset] = useState<AdminDatePreset>('all');
  const [refundTarget, setRefundTarget] = useState<{ payment: PaymentRecord; action: 'approved' | 'rejected' } | null>(
    null
  );

  const filteredPayments = useMemo(
    () => payments.filter((p) => isTimestampInAdminWindow(p.createdAt, { preset: datePreset })),
    [payments, datePreset]
  );

  const analytics = useMemo(
    () => computeRevenueAnalytics(allSubscriptions, filteredPayments, allUsers),
    [allSubscriptions, filteredPayments, allUsers]
  );

  const userMap = useMemo(() => {
    const m = new Map<string, string>();
    allUsers.forEach((u) => m.set(u.uid, `${u.displayName} (${u.companyName || u.email})`));
    return m;
  }, [allUsers]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">Revenue & Subscription Analytics</h2>
          <p className="text-xs text-slate-400">
            Track SaaS recurring revenue (MRR), tier adoption, verified sandbox payments, and authorized refund workflows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const csv = buildAdminRevenueCsv(filteredPayments, allUsers);
              triggerCsvDownload(`fleetmind-revenue-${new Date().toISOString().slice(0, 10)}.csv`, csv);
              void adminRecordExport('revenue_ledger', filteredPayments.length);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 px-3 py-1.5 text-[11px] font-semibold text-orange-300 mr-1"
          >
            <Download className="w-3.5 h-3.5" />
            Export Revenue CSV
          </button>
          {(['all', 'today', '7d', '30d', 'year'] as AdminDatePreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDatePreset(p)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                datePreset === p
                  ? 'bg-orange-500 text-white'
                  : 'border border-slate-800 bg-[#050914] text-slate-300'
              }`}
            >
              {p === 'all' ? 'All Time' : p.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* 8 Revenue KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Subscription Revenue',
            val: `₹${analytics.totalSubscriptionRevenueInr.toLocaleString('en-IN')}`,
            icon: IndianRupee,
            color: 'text-orange-400',
          },
          {
            label: 'Monthly Recurring Revenue (MRR)',
            val: `₹${analytics.mrrInr.toLocaleString('en-IN')}`,
            icon: TrendingUp,
            color: 'text-emerald-400',
          },
          {
            label: 'Active Subscriptions',
            val: analytics.activeSubscriptions,
            icon: CheckCircle2,
            color: 'text-white',
          },
          {
            label: 'Free vs Paid Accounts',
            val: `${analytics.freePlanUsers} Free / ${analytics.paidPlanUsers} Paid`,
            icon: CreditCard,
            color: 'text-sky-400',
          },
          {
            label: 'Cancelled Subscriptions',
            val: analytics.cancelledSubscriptions,
            icon: AlertCircle,
            color: 'text-slate-300',
          },
          {
            label: 'Failed Payments',
            val: analytics.failedPayments,
            icon: AlertCircle,
            color: 'text-red-400',
          },
          {
            label: 'Pending Refund Requests',
            val: analytics.refundRequests,
            icon: RefreshCw,
            color: 'text-amber-400',
          },
          {
            label: 'Active Plans Configured',
            val: `${SUBSCRIPTION_PLANS.length} Tiers`,
            icon: CreditCard,
            color: 'text-white',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{card.label}</span>
                <Icon className="w-4 h-4 text-orange-400/80" />
              </div>
              <p className={`mt-2 text-xl font-bold font-mono tabular-nums ${card.color}`}>{card.val}</p>
            </div>
          );
        })}
      </div>

      {/* Pricing Tiers Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {SUBSCRIPTION_PLANS.map((plan) => (
          <div key={plan.id} className="rounded-xl border border-slate-800 bg-[#0A1120] p-3.5 text-xs">
            <p className="font-bold text-white">{plan.name}</p>
            <p className="text-lg font-bold font-mono text-orange-400 mt-1">{plan.priceLabel}</p>
            <p className="text-[11px] text-slate-400 mt-1">{plan.truckLimit}</p>
          </div>
        ))}
      </div>

      {/* Active Subscriptions Table */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Subscription Accounts</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[720px] text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 px-3">Account</th>
                <th className="py-2.5 px-3">Plan</th>
                <th className="py-2.5 px-3">Billing</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Admin Status Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {allSubscriptions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No active or historical subscriptions recorded yet.
                  </td>
                </tr>
              ) : (
                allSubscriptions.map((sub) => (
                  <tr key={sub.userId}>
                    <td className="py-2.5 px-3 text-white">{userMap.get(sub.userId) || sub.userId}</td>
                    <td className="py-2.5 px-3 font-mono uppercase text-orange-400 font-semibold">{sub.planId}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">
                      ₹{sub.amountInr.toLocaleString('en-IN')} / {sub.billingCycle}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          sub.status === 'active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : sub.status === 'trial'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <select
                        aria-label={`Change subscription status for ${sub.userId}`}
                        value={sub.status}
                        onChange={(e) =>
                          void adminUpdateSubscriptionStatus(sub.userId, e.target.value as SubscriptionState['status'])
                        }
                        className="rounded-lg border border-slate-700 bg-[#050914] px-2.5 py-1 text-[11px] text-white"
                      >
                        <option value="active">Active</option>
                        <option value="trial">Trial</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Ledger & Refund Queue */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Payment History & Authorized Refund Queue</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px] text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 px-3">Reference</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Plan & Amount</th>
                <th className="py-2.5 px-3">Gateway Status</th>
                <th className="py-2.5 px-3">Refund Status</th>
                <th className="py-2.5 px-3 text-right">Refund Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-2.5 px-3 font-mono text-slate-300">{pay.referenceId}</td>
                    <td className="py-2.5 px-3 text-white">{userMap.get(pay.userId) || pay.userId}</td>
                    <td className="py-2.5 px-3 font-mono text-orange-400">
                      {pay.planId.toUpperCase()} · ₹{pay.amountInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                        {pay.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          pay.refundStatus === 'requested'
                            ? 'bg-amber-500/15 text-amber-300'
                            : pay.refundStatus === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : pay.refundStatus === 'rejected'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {pay.refundStatus || 'none'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-2">
                      {pay.refundStatus === 'requested' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setRefundTarget({ payment: pay, action: 'approved' })}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            Approve Refund
                          </button>
                          <button
                            type="button"
                            onClick={() => setRefundTarget({ payment: pay, action: 'rejected' })}
                            className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-semibold text-red-300"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500">No action needed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmActionModal
        open={Boolean(refundTarget)}
        title={`${refundTarget?.action === 'approved' ? 'Approve' : 'Reject'} Refund (${
          refundTarget?.payment.referenceId || ''
        })`}
        description={`Confirming this action updates payment ${refundTarget?.payment.referenceId} (₹${refundTarget?.payment.amountInr}) and records a permanent audit entry.`}
        confirmLabel={refundTarget?.action === 'approved' ? 'Approve Authorized Refund' : 'Reject Refund Request'}
        tone={refundTarget?.action === 'approved' ? 'warning' : 'danger'}
        onCancel={() => setRefundTarget(null)}
        onConfirm={async () => {
          if (refundTarget) {
            await adminHandlePaymentRefund(refundTarget.payment.id, refundTarget.action);
            setRefundTarget(null);
          }
        }}
      />
    </div>
  );
};
