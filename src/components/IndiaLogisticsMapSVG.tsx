import React from 'react';

const HUBS = [
  { id: 'del', name: 'Delhi NCR', x: 162, y: 112 },
  { id: 'jai', name: 'Jaipur', x: 136, y: 146 },
  { id: 'ahm', name: 'Ahmedabad', x: 96, y: 204 },
  { id: 'bom', name: 'Mumbai', x: 108, y: 266 },
  { id: 'pun', name: 'Pune', x: 126, y: 282 },
  { id: 'nag', name: 'Nagpur', x: 196, y: 230 },
  { id: 'kol', name: 'Kolkata', x: 292, y: 198 },
  { id: 'hyd', name: 'Hyderabad', x: 186, y: 294 },
  { id: 'blr', name: 'Bengaluru', x: 166, y: 356 },
  { id: 'maa', name: 'Chennai', x: 214, y: 358 },
];

const CORRIDORS: [string, string][] = [
  ['del', 'jai'],
  ['jai', 'ahm'],
  ['ahm', 'bom'],
  ['bom', 'pun'],
  ['pun', 'blr'],
  ['blr', 'maa'],
  ['del', 'nag'],
  ['nag', 'hyd'],
  ['hyd', 'blr'],
  ['del', 'kol'],
  ['kol', 'maa'],
  ['bom', 'nag'],
];

export const IndiaLogisticsMapSVG: React.FC = () => {
  const byId = Object.fromEntries(HUBS.map((h) => [h.id, h]));

  return (
    <div className="relative rounded-2xl border border-slate-800/90 bg-[#0B1426]/90 p-5 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-3 mb-3">
        <div>
          <p className="text-xs font-medium text-orange-400">National Freight Grid</p>
          <h3 className="text-sm font-semibold text-white">National Highway Corridor Network</h3>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-400">10 Hubs · Golden Quadrilateral</span>
      </div>

      <svg
        viewBox="0 0 380 430"
        className="w-full h-auto max-h-[380px]"
        role="img"
        aria-label="Animated logistics corridor map across major Indian freight hubs"
      >
        <defs>
          <linearGradient id="indiaFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#13223E" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#0A1324" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="corridorStroke" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FB923C" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>

        {/* Stylized geographic silhouette of India */}
        <path
          d="M158 24 L196 42 L202 72 L238 96 L278 124 L318 118 L348 134 L334 176 L302 204 L268 246 L236 296 L216 364 L182 406 L160 398 L142 354 L122 308 L100 258 L64 218 L54 186 L86 168 L110 128 L134 84 L144 48 Z"
          fill="url(#indiaFill)"
          stroke="#1E355E"
          strokeWidth="1.5"
        />

        {/* Static faint base corridor grid */}
        {CORRIDORS.map(([fromId, toId]) => {
          const a = byId[fromId];
          const b = byId[toId];
          return (
            <line
              key={`base-${fromId}-${toId}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="#1E3A5F"
              strokeWidth="1.5"
            />
          );
        })}

        {/* Animated orange freight movement lines */}
        {CORRIDORS.map(([fromId, toId], idx) => {
          const a = byId[fromId];
          const b = byId[toId];
          return (
            <line
              key={`anim-${fromId}-${toId}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="url(#corridorStroke)"
              strokeWidth="2"
              strokeDasharray="6 10"
              strokeLinecap="round"
              className="animate-route-dash"
              style={{ animationDelay: `${idx * 0.18}s` }}
            />
          );
        })}

        {/* Hub markers and labels */}
        {HUBS.map((hub) => (
          <g key={hub.id}>
            <circle cx={hub.x} cy={hub.y} r="7" fill="#F97316" fillOpacity="0.22" />
            <circle cx={hub.x} cy={hub.y} r="3.5" fill="#F97316" stroke="#070D1A" strokeWidth="1.5" />
            <text
              x={hub.x + (hub.id === 'ahm' || hub.id === 'bom' || hub.id === 'jai' ? -8 : 8)}
              y={hub.y + 4}
              textAnchor={hub.id === 'ahm' || hub.id === 'bom' || hub.id === 'jai' ? 'end' : 'start'}
              className="fill-slate-300 text-[10px] font-medium"
            >
              {hub.name}
            </text>
          </g>
        ))}
      </svg>

      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3 text-xs">
        <div>
          <span className="text-slate-400">Northern Trunk</span>
          <p className="font-semibold text-white mt-0.5">Delhi NCR ↔ Jaipur ↔ Ahmedabad</p>
        </div>
        <div>
          <span className="text-slate-400">High-Density Trunk</span>
          <p className="font-semibold text-white mt-0.5">Mumbai ↔ Pune ↔ Bengaluru</p>
        </div>
      </div>
    </div>
  );
};
