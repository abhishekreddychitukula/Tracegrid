import { useEffect, useState } from 'react';
import {
  BellRing,
  Briefcase,
  Car,
  CheckCircle2,
  MapPin,
  PawPrint,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface ScenarioFrame {
  id: 'belongings' | 'vehicles' | 'pets';
  tabLabel: string;
  icon: typeof Briefcase;
  refBadge: string;
  inputTitle: string;
  locationLabel: string;
  coords: string;
  attributes: Array<{ key: string; value: string }>;
  pipelineStep: string;
  outcomeBadge: string;
  outcomeTone: 'teal' | 'rose' | 'emerald';
  outcomeDetail: string;
}

const SCENARIOS: ScenarioFrame[] = [
  {
    id: 'belongings',
    tabLabel: 'Belongings',
    icon: Briefcase,
    refBadge: 'Rough Sketch Input',
    inputTitle: 'Navy Canvas Backpack · Lost',
    locationLabel: 'Indiranagar Metro · ~275m grid',
    coords: '12.9784° N, 77.6408° E',
    attributes: [
      { key: 'objectType', value: 'Backpack' },
      { key: 'colour', value: 'Navy Blue' },
      { key: 'feature', value: 'Yellow zipper pull' },
    ],
    pipelineStep: 'Gemini Extraction -> Private Found Match (84/100)',
    outcomeBadge: 'Owner Q&A Verified',
    outcomeTone: 'emerald',
    outcomeDetail: 'Claimant answered hidden pocket prompt without seeing expected answer.',
  },
  {
    id: 'vehicles',
    tabLabel: 'Vehicles',
    icon: Car,
    refBadge: 'Actual Photo Input',
    inputTitle: 'Matte Grey Yamaha MT-07 · Stolen',
    locationLabel: 'Koramangala 4th Block · 15 km radius',
    coords: '12.9352° N, 77.6245° E',
    attributes: [
      { key: 'vehicleType', value: 'Motorcycle' },
      { key: 'make', value: 'Yamaha MT-07' },
      { key: 'mark', value: 'Cracked left mirror' },
    ],
    pipelineStep: 'Critical Geo-Alert -> Community Sighting Analysed',
    outcomeBadge: 'Urgent Sighting Matched',
    outcomeTone: 'rose',
    outcomeDetail: 'Sighting timestamp + attributes matched (79/100). Plate stays redacted.',
  },
  {
    id: 'pets',
    tabLabel: 'Pets',
    icon: PawPrint,
    refBadge: 'AI Reference Input',
    inputTitle: 'Golden Retriever · Missing',
    locationLabel: 'Cubbon Park Gate · 10 km alert',
    coords: '12.9763° N, 77.5929° E',
    attributes: [
      { key: 'species', value: 'Dog' },
      { key: 'colour', value: 'Golden / Tan' },
      { key: 'marking', value: 'Blue nylon collar' },
    ],
    pipelineStep: 'Opted-In Neighbor Alert -> Sighting Photo Evaluated',
    outcomeBadge: 'High Confidence Lead',
    outcomeTone: 'teal',
    outcomeDetail: 'Nearby sighting confirmed collar & chest blaze; owner notified via FCM.',
  },
];

function ScenarioIllustration({ id }: { id: ScenarioFrame['id'] }) {
  if (id === 'belongings') {
    return (
      <svg
        viewBox="0 0 120 96"
        className="h-20 w-24 text-teal-300"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M42 24C42 15 78 15 78 24"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect
          x="30"
          y="24"
          width="60"
          height="58"
          rx="12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
        <rect
          x="39"
          y="48"
          width="42"
          height="24"
          rx="6"
          stroke="#94A3B8"
          strokeWidth="2"
        />
        <line x1="44" y1="54" x2="76" y2="54" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
        <circle cx="72" cy="54" r="3" fill="#FBBF24" />
      </svg>
    );
  }
  if (id === 'vehicles') {
    return (
      <svg
        viewBox="0 0 120 96"
        className="h-20 w-24 text-amber-300"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="30" cy="68" r="14" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="90" cy="68" r="14" stroke="currentColor" strokeWidth="2.5" />
        <path
          d="M30 68L48 40H74L90 68M46 40L38 28H28M62 40L72 30H82"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="38" cy="24" r="3.5" stroke="#FB7185" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 120 96"
      className="h-20 w-24 text-emerald-300"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M36 42C30 30 38 20 46 28L52 34H68L74 28C82 20 90 30 84 42V62C84 74 74 82 60 82C46 82 36 74 36 62V42Z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="51" cy="48" r="2.5" fill="currentColor" />
      <circle cx="69" cy="48" r="2.5" fill="currentColor" />
      <path d="M56 58H64L60 63L56 58Z" fill="currentColor" />
      <path d="M40 71C48 76 72 76 80 71" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function HeroRecoverySimulator() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SCENARIOS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const current = SCENARIOS[activeIndex];
  const badgeClasses =
    current.outcomeTone === 'rose'
      ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
      : current.outcomeTone === 'emerald'
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
        : 'bg-teal-500/20 text-teal-300 border-teal-500/30';

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-2xl border border-[#262A30] bg-[#111315] p-5 text-white shadow-2xl"
    >
      {/* Top bar with live scenario tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-teal-400" />
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-slate-300">
            Live Pipeline Preview
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1">
          {SCENARIOS.map((sc, idx) => {
            const Icon = sc.icon;
            const active = idx === activeIndex;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setPaused(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-white text-[#111315] shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {sc.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated active stage */}
      <div key={current.id} className="mt-4 space-y-4 animate-fade-slide-up">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
          {/* Visual Scanner Box */}
          <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#181B20] p-4 sm:col-span-5">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent animate-scan-line" />
            <span className="self-start rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-200">
              {current.refBadge}
            </span>
            <div className="my-2">
              <ScenarioIllustration id={current.id} />
            </div>
            <p className="text-center text-xs font-semibold text-white">
              {current.inputTitle}
            </p>
          </div>

          {/* Extracted Attributes & Geo Grid */}
          <div className="flex flex-col justify-between gap-3 sm:col-span-7">
            <div className="rounded-xl border border-white/10 bg-[#181B20] p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Gemini Structured Extraction
              </div>
              <dl className="mt-2.5 space-y-1.5 text-xs">
                {current.attributes.map((attr) => (
                  <div
                    key={attr.key}
                    className="flex items-center justify-between gap-2 rounded bg-white/[0.04] px-2.5 py-1"
                  >
                    <dt className="font-mono text-[11px] text-slate-400">{attr.key}</dt>
                    <dd className="font-medium text-white">{attr.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#181B20] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-7 w-7 items-center justify-center">
                  <span className="absolute h-7 w-7 rounded-full border border-teal-400/50 animate-trace-pulse" />
                  <MapPin className="relative h-4 w-4 text-teal-400" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-medium text-white">{current.locationLabel}</p>
                  <p className="font-mono text-[10px] text-slate-400">{current.coords}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom outcome strip */}
        <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              {current.id === 'vehicles' ? (
                <BellRing className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
              )}
              {current.pipelineStep}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClasses}`}
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              {current.outcomeBadge}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">{current.outcomeDetail}</p>
        </div>
      </div>
    </div>
  );
}
