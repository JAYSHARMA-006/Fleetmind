import React, { useMemo, useState } from 'react';
import { Database, MapPin } from 'lucide-react';
import { useFleet } from '../../context/FleetContext';
import { computeIndiaStateAnalytics } from '../../utils/adminAnalytics';

const STATE_COORDS: Record<string, { x: number; y: number; code: string }> = {
  Punjab: { x: 165, y: 105, code: 'PB' },
  Haryana: { x: 178, y: 132, code: 'HR' },
  'Delhi NCR': { x: 195, y: 142, code: 'DL' },
  Rajasthan: { x: 130, y: 175, code: 'RJ' },
  'Uttar Pradesh': { x: 245, y: 165, code: 'UP' },
  Bihar: { x: 315, y: 185, code: 'BR' },
  'West Bengal': { x: 350, y: 215, code: 'WB' },
  Gujarat: { x: 95, y: 235, code: 'GJ' },
  'Madhya Pradesh': { x: 205, y: 225, code: 'MP' },
  Maharashtra: { x: 155, y: 285, code: 'MH' },
  Telangana: { x: 225, y: 315, code: 'TS' },
  'Andhra Pradesh': { x: 245, y: 355, code: 'AP' },
  Karnataka: { x: 175, y: 365, code: 'KA' },
  'Tamil Nadu': { x: 215, y: 415, code: 'TN' },
  Kerala: { x: 175, y: 430, code: 'KL' },
};

export const AdminIndiaAnalyticsSection: React.FC = () => {
  const { allUsers, transporters, trucks, drivers, trips } = useFleet();

  const rows = useMemo(
    () =>
      computeIndiaStateAnalytics({
        users: allUsers,
        transporters,
        trucks,
        drivers,
        trips,
      }),
    [allUsers, transporters, trucks, drivers, trips]
  );

  const [selectedState, setSelectedState] = useState<string | null>(rows[0]?.state || null);

  const activeRow = rows.find((r) => r.state === selectedState) || rows[0] || null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">India Regional & State Logistics Analytics</h2>
          <p className="text-xs text-slate-400">
            Click any Indian state node or directory row to inspect real platform distribution across regions.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#050914] px-3 py-2 text-[11px] text-slate-300">
          <Database className="w-3.5 h-3.5 text-orange-400" />
          <span>Strictly aggregated from database records (no fabricated state data)</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Interactive India Map */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-orange-400" /> Interactive India State Footprint
            </span>
            <span className="text-[11px] font-mono text-orange-400">{rows.length} Active States</span>
          </div>

          <svg viewBox="0 0 440 490" className="w-full max-w-[340px] h-auto" aria-label="India state logistics analytics map">
            {/* Clean stylized India boundary */}
            <path
              d="M175,35 L215,48 L228,88 L260,115 L292,145 L362,165 L395,155 L408,192 L372,228 L345,258 L302,292 L262,348 L242,425 L204,468 L178,452 L152,395 L132,325 L105,272 L65,248 L88,205 L108,152 L145,105 L155,58 Z"
              fill="#070D1A"
              stroke="#1E293B"
              strokeWidth="2"
            />
            {Object.entries(STATE_COORDS).map(([stateName, coord]) => {
              const row = rows.find((r) => r.state === stateName);
              const hasData = Boolean(row);
              const isSelected = activeRow?.state === stateName;
              const radius = hasData ? Math.min(18, 8 + ((row?.transporters || 0) + (row?.trucks || 0)) * 1.5) : 5;
              return (
                <g
                  key={stateName}
                  onClick={() => hasData && setSelectedState(stateName)}
                  className={hasData ? 'cursor-pointer' : 'opacity-45'}
                >
                  <circle
                    cx={coord.x}
                    cy={coord.y}
                    r={radius}
                    fill={isSelected ? '#F97316' : hasData ? '#FB923C' : '#334155'}
                    fillOpacity={isSelected ? 0.95 : hasData ? 0.65 : 0.4}
                    stroke={isSelected ? '#FFFFFF' : '#0F172A'}
                    strokeWidth={isSelected ? 2 : 1.5}
                  />
                  <text
                    x={coord.x}
                    y={coord.y + 3}
                    textAnchor="middle"
                    className="fill-white text-[8px] font-bold pointer-events-none select-none"
                  >
                    {coord.code}
                  </text>
                </g>
              );
            })}
          </svg>

          {activeRow && (
            <div className="w-full rounded-xl border border-orange-500/30 bg-[#050914] p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{activeRow.state}</span>
                <span className="text-[11px] font-mono text-orange-400">Selected State</span>
              </div>
              <div className="grid grid-cols-5 gap-2 text-center">
                <div>
                  <span className="text-[10px] text-slate-500 block">Transp.</span>
                  <span className="font-mono font-bold text-white">{activeRow.transporters}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Trucks</span>
                  <span className="font-mono font-bold text-white">{activeRow.trucks}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Drivers</span>
                  <span className="font-mono font-bold text-white">{activeRow.drivers}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Shippers</span>
                  <span className="font-mono font-bold text-white">{activeRow.cargoProviders}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">Trips</span>
                  <span className="font-mono font-bold text-orange-400">{activeRow.activeTrips}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* State Analytics Table */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0A1120] p-5 overflow-x-auto">
          <h3 className="text-sm font-bold text-white mb-4">State-Wise Ecosystem Breakdown</h3>
          {rows.length === 0 ? (
            <p className="text-xs text-slate-400 py-10 text-center">
              No state-level operational records found in the database yet.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 px-3">State / Region</th>
                  <th className="py-2.5 px-3">Transporters</th>
                  <th className="py-2.5 px-3">Trucks</th>
                  <th className="py-2.5 px-3">Drivers</th>
                  <th className="py-2.5 px-3">Cargo Providers</th>
                  <th className="py-2.5 px-3">Active Trips</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rows.map((row) => (
                  <tr
                    key={row.state}
                    onClick={() => setSelectedState(row.state)}
                    className={`cursor-pointer transition-colors ${
                      activeRow?.state === row.state ? 'bg-orange-500/10' : 'hover:bg-slate-900/40'
                    }`}
                  >
                    <td className="py-3 px-3 font-semibold text-white">{row.state}</td>
                    <td className="py-3 px-3 font-mono text-orange-400">{row.transporters}</td>
                    <td className="py-3 px-3 font-mono text-slate-200">{row.trucks}</td>
                    <td className="py-3 px-3 font-mono text-slate-200">{row.drivers}</td>
                    <td className="py-3 px-3 font-mono text-slate-200">{row.cargoProviders}</td>
                    <td className="py-3 px-3 font-mono text-emerald-400">{row.activeTrips}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
