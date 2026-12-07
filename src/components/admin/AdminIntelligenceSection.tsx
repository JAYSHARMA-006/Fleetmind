import React, { useMemo, useState } from 'react';
import { Bot, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import {
  buildAdminAiSummaryPayload,
  buildAdminOfflineAiReply,
  computeIndiaStateAnalytics,
  computeRevenueAnalytics,
  computeSuperAdminKPIs,
} from '../../utils/adminAnalytics';

const SUGGESTED_PROMPTS = [
  'How many transporters registered this month?',
  'Which subscription plan is most popular?',
  'What is our monthly recurring revenue?',
  'Which state has the highest number of registered transporters?',
  'How many active trucks are registered on FleetMind?',
  'Summarize marketplace booking activity',
  'How many users are on free vs paid plans?',
  'Generate a monthly business report',
];

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'live' | 'demo_fallback';
}

export const AdminIntelligenceSection: React.FC = () => {
  const {
    allUsers,
    transporters,
    trucks,
    drivers,
    cargoListings,
    bookings,
    trips,
    payments,
    allSubscriptions,
    isAdminSandbox,
    adminSessionToken,
  } = useFleet();

  const summaryPayload = useMemo(() => {
    const kpis = computeSuperAdminKPIs({
      users: allUsers,
      transporters,
      trucks,
      drivers,
      cargoListings,
      bookings,
      trips,
      payments,
      subscriptions: allSubscriptions,
    });
    const revenue = computeRevenueAnalytics(allSubscriptions, payments, allUsers);
    const stateAnalytics = computeIndiaStateAnalytics({
      users: allUsers,
      transporters,
      trucks,
      drivers,
      trips,
    });
    return buildAdminAiSummaryPayload({
      kpis,
      revenue,
      stateAnalytics,
      tripsCount: trips.length,
      reportedListingsCount: cargoListings.filter((l) => l.status === 'reported').length,
    });
  }, [allUsers, transporters, trucks, drivers, cargoListings, bookings, trips, payments, allSubscriptions]);

  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'init-1',
      role: 'assistant',
      text: 'Welcome to FleetMind Intelligence. Ask executive questions about platform growth, MRR, state concentration, fleet utilization, or request a monthly CEO report. Queries strictly analyze aggregated platform metrics with zero personal user data.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const askIntelligence = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatTurn = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/admin/ai-intelligence', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(adminSessionToken ? { Authorization: `Bearer ${adminSessionToken}` } : {}),
        },
        body: JSON.stringify({
          question: trimmed,
          aggregatedSummary: summaryPayload,
          sandboxPreview: isAdminSandbox || !adminSessionToken,
        }),
      });
      const data = await res.json();
      if (res.ok && data.mode === 'live' && data.reply) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: data.reply, mode: 'live' },
        ]);
      } else {
        const offline = buildAdminOfflineAiReply(trimmed, summaryPayload);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: offline, mode: 'demo_fallback' },
        ]);
      }
    } catch {
      const offline = buildAdminOfflineAiReply(trimmed, summaryPayload);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: offline, mode: 'demo_fallback' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">FleetMind Intelligence (CEO AI)</h2>
            <p className="text-xs text-slate-400">
              Platform-wide executive intelligence grounded strictly in aggregated database metrics.
            </p>
          </div>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-300">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Zero PII Exposure Enforced</span>
        </div>
      </div>

      {/* Suggested Executive Prompts */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-4 space-y-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-orange-400" /> Executive Query Presets
        </p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={loading}
              onClick={() => void askIntelligence(p)}
              className="rounded-lg border border-slate-700 bg-[#050914] hover:border-orange-500/50 px-3 py-1.5 text-xs text-slate-200 transition-colors text-left"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Stream */}
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col h-[420px]">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-orange-500 text-white'
                    : 'border border-slate-800 bg-[#050914] text-slate-200'
                }`}
              >
                {m.text}
                {m.mode === 'demo_fallback' && (
                  <span className="mt-2 block text-[10px] text-slate-500">
                    Computed from aggregated platform analytics snapshot
                  </span>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-orange-400 animate-pulse">
              Analyzing platform-wide FleetMind intelligence...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askIntelligence(input);
          }}
          className="mt-4 pt-3 border-t border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask FleetMind Intelligence about MRR, state growth, bookings, or executive reports..."
            className="flex-1 rounded-xl border border-slate-700 bg-[#050914] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-orange-500 hover:bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Ask
          </button>
        </form>
      </div>
    </div>
  );
};
