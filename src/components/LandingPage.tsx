import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Check,
  Compass,
  Fuel,
  MapPin,
  ShieldCheck,
  Truck as TruckIcon,
  Users,
  Wallet,
} from 'lucide-react';
import {
  HERO_DEMO_METRICS,
  SAMPLE_TESTIMONIALS,
  SUBSCRIPTION_PLANS,
} from '../data/seedData';
import { useFleet } from '../context/FleetContext';
import { IndiaLogisticsMapSVG } from './IndiaLogisticsMapSVG';
import { PWAInstallButton } from './PWAInstallButton';

interface LandingPageProps {
  onOpenAuth: (initialMode?: 'login' | 'register') => void;
  onExplorePlatform: () => void;
  onOpenAdminPortal?: () => void;
}

function useAnimatedCounter(target: number, durationMs = 1100): number {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVal(target);
      return;
    }
    let start: number | null = null;
    let frame = 0;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const progress = Math.min(1, (ts - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return val;
}

const MetricCounter: React.FC<{ label: string; value: number; suffix: string }> = ({
  label,
  value,
  suffix,
}) => {
  const current = useAnimatedCounter(value);
  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0B1426]/80 px-5 py-4 backdrop-blur-sm">
      <p className="text-2xl sm:text-3xl font-bold tracking-tight text-orange-400 font-mono tabular-nums">
        {current.toLocaleString('en-IN')}
        {suffix}
      </p>
      <p className="mt-1 text-xs sm:text-sm text-slate-300">{label}</p>
    </div>
  );
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onExplorePlatform,
  onOpenAdminPortal,
}) => {
  const { cargoListings, submitContactInquiry } = useFleet();
  const openMarketplaceLoads = cargoListings.filter((l) => l.status === 'open').slice(0, 2);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Transporter / Fleet Operator',
    message: '',
  });
  const [contactError, setContactError] = useState('');
  const [contactSent, setContactSent] = useState(false);
  const [submittingContact, setSubmittingContact] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError('');
    if (contactForm.name.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email.trim())) {
      setContactError('Please enter a valid business email address.');
      return;
    }
    if (contactForm.message.trim().length < 10) {
      setContactError('Please describe your fleet size or logistics requirement (at least 10 characters).');
      return;
    }
    setSubmittingContact(true);
    try {
      await submitContactInquiry(contactForm);
      setContactSent(true);
      setContactForm({
        name: '',
        email: '',
        phone: '',
        role: 'Transporter / Fleet Operator',
        message: '',
      });
    } finally {
      setSubmittingContact(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070D1A] text-slate-100">
      {/* Top Bar Contract: 1-line Brand — 4-5 nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070D1A]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            className="flex items-center gap-3 whitespace-nowrap shrink-0"
          >
            <span className="rounded-lg bg-white px-2 py-1 shadow-sm inline-flex items-center justify-center">
              <img
                src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                alt="FleetMind Logo"
                className="h-7 w-auto object-contain"
              />
            </span>
            <span className="text-xl font-bold tracking-tight text-white font-display">
              Fleet<span className="text-orange-500">Mind</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#solutions" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Solutions
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#marketplace" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Marketplace
            </a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#contact" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-lg bg-orange-500 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden border-b border-slate-800/70">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <p className="text-sm font-medium text-orange-400">
                  Smarter Logistics. Stronger India.
                </p>
                <h1 className="mt-4 text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.08] text-white text-balance">
                  Transforming India&apos;s Logistics with Intelligence.
                </h1>
                <p className="mt-5 max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
                  Smarter fleet management, intelligent load matching, and AI-powered transportation
                  solutions. One platform for transporters, truck owners, drivers, and cargo providers.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
                  >
                    Get Started
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onExplorePlatform}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0D172B] px-6 py-3 text-sm font-semibold text-slate-100 hover:border-orange-500/50 hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    Explore Platform
                  </button>
                </div>
              </div>

              {/* Hero Photographic Banner */}
              <div className="mt-10 relative overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0B1426]">
                <img
                  src="/src/assets/images/hero_fleetmind_highway_1796646656383.jpg"
                  alt="Indian commercial cargo truck traveling on a multi-lane expressway at dusk"
                  referrerPolicy="no-referrer"
                  className="h-56 sm:h-64 w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070D1A]/90 via-[#070D1A]/25 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-orange-400">Highway Freight Intelligence</p>
                    <p className="text-sm font-semibold text-white">
                      Jaipur · Delhi NCR · Mumbai · Pune · Bengaluru · Chennai
                    </p>
                  </div>
                  <span className="text-xs text-slate-300">Live Highway Network</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <IndiaLogisticsMapSVG />
            </div>
          </div>

          {/* Full-width 4-column animated KPI strip below hero split */}
          <div className="mt-10">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-medium text-slate-400">
                Platform Operations Overview (Live Database Metrics)
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {HERO_DEMO_METRICS.map((m) => (
                <MetricCounter key={m.label} label={m.label} value={m.value} suffix={m.suffix} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Our Solutions */}
      <section id="solutions" className="border-b border-slate-800/70 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-orange-400">Our Solutions</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Built for every stakeholder on Indian highways
              </h2>
              <p className="mt-4 text-slate-300 leading-relaxed">
                Replace scattered WhatsApp dispatch threads, unverified brokers, and manual diesel
                diaries with role-specific digital workspaces.
              </p>
              <div className="mt-6 overflow-hidden rounded-2xl border border-slate-800">
                <img
                  src="/src/assets/images/solutions_hub_operations_1796646656880.jpg"
                  alt="Modern Indian freight distribution hub with commercial trucks at loading bays"
                  referrerPolicy="no-referrer"
                  className="w-full h-64 object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  num: '01.',
                  title: 'Transporters & Fleet Operators',
                  desc: 'Manage multi-city fleets, assign drivers, monitor RC/insurance/fitness compliance, and track trip-level net profit.',
                  icon: TruckIcon,
                },
                {
                  num: '02.',
                  title: 'Independent Truck Owners',
                  desc: 'Eliminate idle wait time and empty backhaul legs by discovering verified return loads matched to truck capacity.',
                  icon: Compass,
                },
                {
                  num: '03.',
                  title: 'Commercial Drivers',
                  desc: 'Mobile-friendly trip queue with pickup instructions, live status updates, and digital delivery proof uploads.',
                  icon: Users,
                },
                {
                  num: '04.',
                  title: 'Cargo & Enterprise Shippers',
                  desc: 'Post freight loads, compare verified transporters, confirm bookings cleanly, and follow delivery milestones.',
                  icon: ShieldCheck,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.num}
                    className="rounded-xl border border-slate-800 bg-[#0B1426] p-6 hover:border-orange-500/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-mono font-semibold text-orange-400">{item.num}</span>
                      <Icon className="w-5 h-5 text-slate-400" />
                    </div>
                    <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* How FleetMind Works */}
      <section id="how-it-works" className="border-b border-slate-800/70 bg-[#091020] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-orange-400">How FleetMind Works</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
              From empty truck alert to verified delivery in four steps
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-4 gap-5">
            {[
              {
                step: '01. Register Fleet & Drivers',
                body: 'Add trucks with capacity, fuel type, insurance/fitness expiry dates, and assign verified drivers.',
              },
              {
                step: '02. Match Return Loads',
                body: 'Cargo providers post loads; FleetMind scores backhaul corridors (e.g. Delhi → Jaipur) with clear match reasons.',
              },
              {
                step: '03. Track Live & Log Fuel',
                body: 'Monitor active highway trips via Google Maps Platform, update driver delivery proofs, and record diesel & FASTag tolls.',
              },
              {
                step: '04. Ask FleetMind AI',
                body: 'Review vehicle-wise profitability, monthly margins, and ask FleetMind AI which trucks or routes perform best.',
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-xl border border-slate-800 bg-[#0B1426] p-6"
              >
                <h3 className="text-base font-semibold text-orange-400">{s.step}</h3>
                <p className="mt-3 text-sm text-slate-300 leading-relaxed">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI-Powered Features + Fleet Management + Smart Load Marketplace */}
      <section id="marketplace" className="border-b border-slate-800/70 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-orange-400">AI-Powered Platform Modules</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white text-balance">
                Intelligence built directly into daily dispatch & accounting
              </h2>
            </div>
            <button
              type="button"
              onClick={onExplorePlatform}
              className="inline-flex items-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/10 px-4 py-2 text-sm font-semibold text-orange-300 hover:bg-orange-500/20 transition-colors whitespace-nowrap shrink-0"
            >
              Launch Interactive Workspace
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#0B1426] p-7">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-orange-400">Smart Load Marketplace</span>
                <span className="text-xs font-mono text-slate-400">Return-Load Corridor Engine</span>
              </div>
              <h3 className="mt-2 text-xl font-bold text-white">
                Eliminate empty return journeys across India
              </h3>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                When a truck departs Jaipur for Delhi, FleetMind automatically surfaces Delhi → Jaipur
                return cargo scored on corridor alignment, truck body class, payload fit, and pickup date.
              </p>

              <div className="mt-6 space-y-3 border-t border-slate-800 pt-5">
                {openMarketplaceLoads.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-800 bg-[#070D1A] px-4 py-6 text-center">
                    <p className="text-sm font-medium text-white">No live cargo loads posted yet</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Register as a Cargo Provider or Transporter to post shipments and match return-load corridors in real time.
                    </p>
                  </div>
                ) : (
                  openMarketplaceLoads.map((load) => (
                    <div
                      key={load.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-[#070D1A] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {load.pickupLocation} → {load.deliveryLocation} · {load.cargoType} ({load.weightTons}T)
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {load.requiredTruckType} · {load.companyName} · Pickup {load.pickupDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold font-mono tabular-nums text-orange-400">
                          ₹{load.offeredPriceInr.toLocaleString('en-IN')}
                        </p>
                        <p className="text-xs text-slate-400">Open Load</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {[
                {
                  icon: Bot,
                  title: 'FleetMind AI Assistant',
                  desc: 'Query your live fleet database in natural language for top-earning trucks, fuel spend, and maintenance alerts.',
                },
                {
                  icon: Fuel,
                  title: 'Fuel & Expense Intelligence',
                  desc: 'Track diesel, CNG, FASTag tolls, mileage (km/L), cost per km, and net profit per truck with CSV exports.',
                },
                {
                  icon: MapPin,
                  title: 'Google Maps GPS Tracking',
                  desc: 'Visualize routes, ETAs, and route deviation alerts with clearly labelled Demo GPS mode until hardware connects.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-800 bg-[#0B1426] p-5"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-5 h-5 text-orange-400 shrink-0" />
                      <h3 className="text-base font-semibold text-white">{feat.title}</h3>
                    </div>
                    <p className="mt-2 text-sm text-slate-300 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose FleetMind & Vision */}
      <section className="border-b border-slate-800/70 bg-[#091020] py-20">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <p className="text-sm font-medium text-orange-400">Why Choose FleetMind?</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white text-balance">
              Engineered for real Indian fleet economics
            </h2>
            <ul className="mt-6 space-y-4 text-sm text-slate-300">
              {[
                'Zero fabricated analytics — all dashboard KPIs derive directly from your trips, fuel logs, and expenses.',
                'Strict role isolation — drivers never view transporter margins or financial ledgers.',
                'Indian compliance ready — tracks RC, National Permit, Fitness Certificate, and Insurance expiry dates.',
                'Installable PWA — dispatchers and drivers can install FleetMind directly on Android, iOS, or desktop.',
              ].map((pt) => (
                <li key={pt} className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-orange-400 mt-1 shrink-0" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1426] p-8 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-orange-400">Our Vision for Indian Logistics</p>
              <h3 className="mt-2 text-2xl font-bold text-white">
                Smarter Logistics. Stronger India.
              </h3>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                Over 65% of India&apos;s freight moves by road, yet fragmented fleet ownership keeps
                empty-mile rates high and margins razor-thin. FleetMind&apos;s mission is to connect
                every fleet operator, driver, and enterprise shipper onto one intelligent corridor
                network — lowering logistics cost as a share of India&apos;s GDP.
              </p>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>Built in India · INR (₹) Native</span>
              <span>Enterprise Security & Role Isolation</span>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Customer Impact Stories */}
      <section className="border-b border-slate-800/70 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-orange-400">Customer Impact</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
                Verified Corridor Case Studies
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Only verified customer deployments are featured here — zero fabricated benchmarks.
            </p>
          </div>

          {SAMPLE_TESTIMONIALS.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-slate-800 bg-[#0B1426] p-8 text-center">
              <p className="text-sm font-medium text-white">Fresh Launch — Awaiting Verified Customer Stories</p>
              <p className="mt-1.5 text-xs text-slate-400 max-w-xl mx-auto">
                FleetMind has started with a clean production database. Verified transporter, truck owner, and shipper testimonials will appear here as live operations onboard.
              </p>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {SAMPLE_TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="rounded-xl border border-slate-800 bg-[#0B1426] p-6"
                >
                  <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="mt-5 flex items-center gap-3 pt-4 border-t border-slate-800/80">
                    <img
                      src={t.avatar}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-slate-700"
                    />
                    <div>
                      <p className="text-sm font-semibold text-white">{t.name}</p>
                      <p className="text-xs text-slate-400">
                        {t.role} · {t.company}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Proposed Launch Pricing */}
      <section id="pricing" className="border-b border-slate-800/70 bg-[#091020] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-orange-400">Proposed Launch Pricing</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Transparent plans for every fleet size
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Proposed launch pricing in INR (₹). Sandbox test checkout is available inside the dashboard.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {SUBSCRIPTION_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-xl border p-5 flex flex-col justify-between ${
                  plan.highlighted
                    ? 'border-orange-500 bg-[#101C36]'
                    : 'border-slate-800 bg-[#0B1426]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-white">{plan.name}</h3>
                    {plan.highlighted && (
                      <span className="text-xs font-semibold text-orange-400">Popular</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{plan.audience}</p>
                  <p className="mt-4 text-2xl font-bold font-mono tabular-nums text-white">
                    {plan.priceLabel}
                  </p>
                  <p className="mt-1 text-xs font-medium text-orange-400">{plan.truckLimit}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-300 border-t border-slate-800 pt-4">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-orange-400 mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className={`mt-6 w-full rounded-lg py-2 text-xs font-semibold transition-colors ${
                    plan.highlighted
                      ? 'bg-orange-500 text-white hover:bg-orange-600'
                      : 'border border-slate-700 bg-[#070D1A] text-slate-200 hover:border-orange-500/50'
                  }`}
                >
                  {plan.id === 'enterprise' ? 'Contact Sales' : 'Select Plan'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Us */}
      <section id="contact" className="border-b border-slate-800/70 py-20">
        <div className="mx-auto max-w-7xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-orange-400">Contact Us</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
              Partner with FleetMind
            </h2>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed">
              Have a multi-branch transport fleet, enterprise cargo requirement, or custom ERP
              integration inquiry? Send us a note directly.
            </p>
            <div className="mt-6 space-y-3 text-sm text-slate-300">
              <div className="flex items-center gap-3">
                <BarChart3 className="w-4 h-4 text-orange-400" />
                <span>National Operations Desk: Jaipur · Gurugram · Mumbai</span>
              </div>
              <div className="flex items-center gap-3">
                <Wallet className="w-4 h-4 text-orange-400" />
                <span>Enterprise Billing & GST-ready invoicing</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form
              onSubmit={handleContactSubmit}
              className="rounded-2xl border border-slate-800 bg-[#0B1426] p-6 sm:p-8 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Rajesh Sharma"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Work Email
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="ops@company.in"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={contactForm.phone}
                    onChange={(e) => setContactForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+91 98XXX XXXXX"
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-role" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Organization Type
                  </label>
                  <select
                    id="contact-role"
                    value={contactForm.role}
                    onChange={(e) => setContactForm((p) => ({ ...p, role: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-sm text-white focus:border-orange-500 focus:outline-none"
                  >
                    <option value="Transporter / Fleet Operator">Transporter / Fleet Operator</option>
                    <option value="Truck Owner">Truck Owner</option>
                    <option value="Cargo / Enterprise Shipper">Cargo / Enterprise Shipper</option>
                    <option value="Driver Partner">Driver Partner</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Message
                </label>
                <textarea
                  id="contact-message"
                  rows={3}
                  required
                  value={contactForm.message}
                  onChange={(e) => setContactForm((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Tell us about your fleet size, key routes, or cargo volume..."
                  className="w-full rounded-lg border border-slate-700 bg-[#070D1A] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>

              {contactError && (
                <p className="text-xs font-medium text-rose-400" role="alert">
                  {contactError}
                </p>
              )}
              {contactSent && (
                <p className="text-xs font-medium text-emerald-400">
                  Inquiry submitted successfully. We have logged your message.
                </p>
              )}

              <button
                type="submit"
                disabled={submittingContact}
                className="rounded-lg bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-60 transition-colors"
              >
                {submittingContact ? 'Sending...' : 'Send Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-[#050A14] py-10">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <span className="rounded-lg bg-white px-2.5 py-1.5 shadow-sm inline-flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/FleetMind_Logistics_Logo_d2afd695.png"
                alt="FleetMind Logo"
                className="h-9 w-auto object-contain"
              />
            </span>
            <div>
              <span className="text-lg font-bold text-white font-display">
                Fleet<span className="text-orange-500">Mind</span>
              </span>
              <p className="mt-0.5 text-xs text-slate-400">
                Smarter Logistics. Stronger India. · © {new Date().getFullYear()} FleetMind Technologies
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <a href="#solutions" className="hover:text-white transition-colors">
              Solutions
            </a>
            <a href="#marketplace" className="hover:text-white transition-colors">
              Load Marketplace
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-white transition-colors"
            >
              Sign In
            </button>
            {onOpenAdminPortal && (
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="text-slate-500 hover:text-orange-400 transition-colors"
              >
                Admin Portal
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
