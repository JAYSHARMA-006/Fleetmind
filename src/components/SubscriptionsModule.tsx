import React, { useState } from 'react';
import { Check, CreditCard, LifeBuoy, ShieldAlert } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { SUBSCRIPTION_PLANS } from '../data/seedData';
import type { PlanId, SupportTicket } from '../types/fleet';
import { formatInr } from '../utils/analytics';

export const SubscriptionsModule: React.FC = () => {
  const { subscription, payments, tickets, changeSubscriptionPlan, submitSupportTicket } = useFleet();
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [processingPlan, setProcessingPlan] = useState<PlanId | null>(null);

  const [ticketForm, setTicketForm] = useState({
    subject: '',
    category: 'billing' as SupportTicket['category'],
    description: '',
  });

  const handlePlanSelect = async (planId: PlanId) => {
    setProcessingPlan(planId);
    try {
      await changeSubscriptionPlan(planId, planId === 'enterprise' ? 'custom' : billingCycle);
    } finally {
      setProcessingPlan(null);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketForm.subject.trim() || !ticketForm.description.trim()) return;
    await submitSupportTicket(ticketForm);
    setTicketForm({ subject: '', category: 'billing', description: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Subscription Plans &amp; Billing</h2>
          <p className="text-xs text-slate-400">
            Transparent SaaS pricing for Indian transporters, fleet owners, and logistics operators.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0B1426] p-1 text-xs">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              billingCycle === 'monthly' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('annual')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              billingCycle === 'annual' ? 'bg-orange-500 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            Annual (2 Months Free)
          </button>
        </div>
      </div>

      {/* Explicit Sandbox Checkout Notice */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Test / Sandbox Payment Mode:</strong> Plan upgrades run through the FleetMind Sandbox Checkout Gateway with no real bank or card charges.
          </span>
        </div>
        <span className="font-mono text-amber-300">
          Current Plan: {subscription.planId.toUpperCase()} ({subscription.status})
        </span>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = subscription.planId === plan.id;
          const displayPrice =
            plan.priceMonthlyInr === null
              ? 'Custom'
              : plan.priceMonthlyInr === 0
              ? '₹0'
              : billingCycle === 'annual'
              ? `${formatInr(plan.priceMonthlyInr * 10)}/yr`
              : `${formatInr(plan.priceMonthlyInr)}/mo`;

          return (
            <div
              key={plan.id}
              className={`rounded-xl border p-5 flex flex-col justify-between ${
                plan.highlighted
                  ? 'border-orange-500 bg-[#0D182E]'
                  : 'border-slate-800 bg-[#0B1426]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-white">{plan.name}</h3>
                  {isCurrent && (
                    <span className="text-[11px] font-semibold text-emerald-400">Active</span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400 min-h-[32px]">{plan.audience}</p>
                <p className="mt-3 text-2xl font-bold font-mono tabular-nums text-white">{displayPrice}</p>
                <p className="text-xs font-medium text-orange-400 mt-1">{plan.truckLimit}</p>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || processingPlan === plan.id}
                onClick={() => void handlePlanSelect(plan.id)}
                className={`mt-5 w-full rounded-lg py-2 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 cursor-default'
                    : 'bg-orange-500 hover:bg-orange-600 text-white'
                }`}
              >
                {isCurrent
                  ? 'Current Plan'
                  : processingPlan === plan.id
                  ? 'Processing Sandbox...'
                  : plan.id === 'enterprise'
                  ? 'Request Enterprise Sandbox'
                  : `Switch to ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Billing History & Support Ticket */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
            Sandbox Billing &amp; Transaction History
          </h3>
          {payments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No subscription transactions yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3 font-medium">Reference ID</th>
                    <th className="py-2 pr-3 font-medium">Plan</th>
                    <th className="py-2 pr-3 font-medium">Mode</th>
                    <th className="py-2 pr-3 text-right font-medium">Amount</th>
                    <th className="py-2 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-3 font-mono text-white">{p.referenceId}</td>
                      <td className="py-2.5 pr-3 capitalize text-slate-300">{p.planId}</td>
                      <td className="py-2.5 pr-3 text-amber-300">Test / Sandbox</td>
                      <td className="py-2.5 pr-3 text-right font-mono text-white">
                        {formatInr(p.amountInr)}
                      </td>
                      <td className="py-2.5 text-right text-emerald-400 capitalize">
                        {p.status.replace('_', ' ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0B1426] p-5">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <LifeBuoy className="w-4 h-4 text-orange-400" />
            <h3 className="text-sm font-semibold text-white">Support &amp; Billing Helpdesk</h3>
          </div>
          <form onSubmit={handleTicketSubmit} className="mt-4 space-y-3 text-xs">
            <label className="block">
              <span className="text-slate-300 font-medium">Category</span>
              <select
                value={ticketForm.category}
                onChange={(e) =>
                  setTicketForm((s) => ({ ...s, category: e.target.value as SupportTicket['category'] }))
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
              >
                <option value="billing">Billing &amp; Subscription</option>
                <option value="technical">Technical / GPS Help</option>
                <option value="complaint">Service Complaint</option>
                <option value="fraud_report">Report Suspicious Load / Fraud</option>
              </select>
            </label>
            <label className="block">
              <span className="text-slate-300 font-medium">Subject</span>
              <input
                type="text"
                placeholder="e.g. Need GST invoice copy or load verification"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm((s) => ({ ...s, subject: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                required
              />
            </label>
            <label className="block">
              <span className="text-slate-300 font-medium">Details</span>
              <textarea
                rows={3}
                placeholder="Describe your request for the FleetMind support team..."
                value={ticketForm.description}
                onChange={(e) => setTicketForm((s) => ({ ...s, description: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3 py-2 text-white"
                required
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-lg bg-orange-500 hover:bg-orange-600 py-2 font-semibold text-white"
            >
              Submit Support Ticket
            </button>
          </form>

          {tickets.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
              <p className="text-xs font-medium text-slate-300">Recent Tickets ({tickets.length})</p>
              {tickets.slice(0, 3).map((t) => (
                <div key={t.id} className="rounded-lg bg-[#070D1A] border border-slate-800 p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-white flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-orange-400" />
                      {t.subject}
                    </span>
                    <span className="capitalize text-[11px] text-amber-300">{t.status.replace('_', ' ')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
