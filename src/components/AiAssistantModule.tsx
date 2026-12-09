import React, { useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { useFleet } from '../context/FleetContext';
import { buildDemoAssistantReply } from '../utils/aiDemoFallback';
import { calculateFleetKPIs, calculateFuelMetrics, calculateVehicleProfitability } from '../utils/analytics';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: 'live' | 'demo';
}

const SUGGESTED_PROMPTS = [
  'Which truck generated the highest profit?',
  'How much did I spend on fuel this month?',
  'Which vehicle needs maintenance?',
  'Show my most profitable routes',
  'Which trucks are currently available?',
];

export const AiAssistantModule: React.FC = () => {
  const { trucks, trips, expenses, fuelRecords, drivers } = useFleet();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [offlineAnalyticsNotice, setOfflineAnalyticsNotice] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome to FleetMind AI. Ask about vehicle profitability, diesel spend, maintenance status, available trucks, or corridor yields.',
      mode: 'live',
    },
  ]);

  const sendQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const kpis = calculateFleetKPIs(trucks, trips, expenses, { preset: 'all' });
      const fuel = calculateFuelMetrics(fuelRecords, trucks);
      const profitability = calculateVehicleProfitability(trucks, trips, expenses);

      const fleetContext = {
        kpis,
        fuelSummary: {
          totalFuelExpense: fuel.totalFuelExpense,
          averageMileageKmPerL: fuel.averageMileageKmPerL,
          fuelCostPerKm: fuel.fuelCostPerKm,
        },
        trucks: trucks.map((t) => ({
          reg: t.registrationNumber,
          type: t.truckType,
          location: t.currentLocation,
          status: t.availabilityStatus,
          insuranceExpiry: t.insuranceExpiry,
          fitnessExpiry: t.fitnessExpiry,
        })),
        profitability,
        activeDrivers: drivers.length,
        recentTrips: trips.slice(0, 8).map((tr) => ({
          route: `${tr.origin} -> ${tr.destination}`,
          truck: tr.truckRegistration,
          revenueInr: tr.revenueInr,
          status: tr.status,
        })),
      };

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          fleetContext,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { reply?: string; mode?: string };
        if (data.mode === 'live' && data.reply) {
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              text: data.reply!.replace(/\*\*(.*?)\*\*/g, '$1'),
              mode: 'live',
            },
          ]);
          setOfflineAnalyticsNotice(false);
          return;
        }
      }

      // Unconfigured Gemini API key or transient upstream unavailability -> deterministic local fleet calculation
      setOfflineAnalyticsNotice(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: buildDemoAssistantReply(trimmed, trucks, trips, expenses, fuelRecords).replace(
            /\*\*(.*?)\*\*/g,
            '$1'
          ),
          mode: 'demo',
        },
      ]);
    } catch {
      setOfflineAnalyticsNotice(true);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: buildDemoAssistantReply(trimmed, trucks, trips, expenses, fuelRecords),
          mode: 'demo',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-400" />
            FleetMind AI Assistant
          </h2>
          <p className="text-xs text-slate-400">
            Ask operational questions grounded directly in your fleet, fuel, trip, and expense records.
          </p>
        </div>
        {offlineAnalyticsNotice && (
          <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200">
            Local Fleet Analytics Engine (Gemini API Offline)
          </span>
        )}
      </div>

      {/* Suggested prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => void sendQuestion(prompt)}
            className="rounded-lg border border-slate-800 bg-[#0B1426] hover:border-orange-500/60 px-3 py-1.5 text-xs text-slate-200 transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Panel */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1426] flex flex-col h-[500px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-orange-500/15 border border-orange-500/30 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-orange-400" />
                </div>
              )}
              <div
                className={`max-w-[78%] rounded-xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-orange-500 text-white'
                    : 'bg-[#070D1A] border border-slate-800 text-slate-200'
                }`}
              >
                {msg.text}
                {msg.role === 'assistant' && msg.mode === 'demo' && (
                  <span className="block mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-amber-300">
                    Computed via local FleetMind analytics engine
                  </span>
                )}
              </div>
              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4 text-slate-200" />
                </div>
              )}
            </div>
          ))}
          {sending && (
            <div className="text-xs text-slate-400 pl-11">Analyzing fleet records...</div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="border-t border-slate-800 p-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask FleetMind AI about profits, diesel mileage, available trucks, or corridors..."
            className="flex-1 rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold text-white transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Ask AI
          </button>
        </form>
      </div>
    </div>
  );
};
