import { useEffect, useState } from 'react';
import {
  Briefcase,
  Car,
  CheckCircle2,
  MapPin,
  PawPrint,
  ShieldCheck,
} from 'lucide-react';

interface ScenarioFrame {
  id: 'belongings' | 'vehicles' | 'pets';
  tabLabel: string;
  icon: typeof Briefcase;
  refBadge: string;
  inputTitle: string;
  reportTypeLabel: string;
  locationLabel: string;
  coords: string;
  attributes: Array<{ key: string; value: string }>;
  matchScore: string;
  outcomeBadge: string;
  outcomeDetail: string;
}

const SCENARIOS: ScenarioFrame[] = [
  {
    id: 'belongings',
    tabLabel: 'Belongings',
    icon: Briefcase,
    refBadge: 'Rough Sketch',
    inputTitle: 'Navy Canvas Backpack',
    reportTypeLabel: 'Lost Report',
    locationLabel: 'Indiranagar Metro (~275m grid)',
    coords: '12.9784, 77.6408',
    attributes: [
      { key: 'Object Type', value: 'Backpack' },
      { key: 'Colour', value: 'Navy Blue' },
      { key: 'Distinctive Feature', value: 'Yellow zipper pull' },
    ],
    matchScore: '84 / 100',
    outcomeBadge: 'Owner Q&A Verified',
    outcomeDetail:
      'Matched against Found report via Gemini attributes and verified with private ownership questions.',
  },
  {
    id: 'vehicles',
    tabLabel: 'Vehicles',
    icon: Car,
    refBadge: 'Actual Photo',
    inputTitle: 'Matte Grey Yamaha MT-07',
    reportTypeLabel: 'Stolen · Urgent',
    locationLabel: 'Koramangala 4th Block (15 km alert)',
    coords: '12.9352, 77.6245',
    attributes: [
      { key: 'Vehicle Type', value: 'Motorcycle' },
      { key: 'Make & Model', value: 'Yamaha MT-07' },
      { key: 'Identifying Mark', value: 'Cracked left mirror' },
    ],
    matchScore: '79 / 100',
    outcomeBadge: 'Community Sighting Matched',
    outcomeDetail:
      'Targeted local alert triggered a community sighting; registration details remain redacted publicly.',
  },
  {
    id: 'pets',
    tabLabel: 'Pets',
    icon: PawPrint,
    refBadge: 'Reference Image',
    inputTitle: 'Golden Retriever',
    reportTypeLabel: 'Missing',
    locationLabel: 'Cubbon Park Gate (10 km alert)',
    coords: '12.9763, 77.5929',
    attributes: [
      { key: 'Species', value: 'Dog' },
      { key: 'Coat Colour', value: 'Golden / Tan' },
      { key: 'Markings & Collar', value: 'Blue nylon collar' },
    ],
    matchScore: '88 / 100',
    outcomeBadge: 'Nearby Sighting Logged',
    outcomeDetail:
      'Opted-in neighbor submitted a sighting photo; Gemini coat & collar attributes matched and notified owner.',
  },
];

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

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      {/* Calm Light Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
        <span className="text-xs font-semibold text-slate-600">
          Workflow Example
        </span>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
          {SCENARIOS.map((sc, idx) => {
            const Icon = sc.icon;
            const active = idx === activeIndex;
            return (
              <button
                key={sc.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveIndex(idx);
                  setPaused(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {sc.tabLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content Preview */}
      <div key={current.id} className="space-y-4 p-5 animate-fade-in-subtle">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                {current.reportTypeLabel}
              </span>
              <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {current.refBadge}
              </span>
            </div>
            <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
              {current.inputTitle}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {current.locationLabel}
              <span className="font-mono text-[11px] text-slate-400">
                ({current.coords})
              </span>
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-500">
              Match Score
            </span>
            <span className="font-mono text-sm font-bold text-brand-700">
              {current.matchScore}
            </span>
          </div>
        </div>

        {/* Structured Attributes Table */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Extracted Structured Attributes
          </p>
          <dl className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/50 text-xs">
            {current.attributes.map((attr) => (
              <div
                key={attr.key}
                className="flex items-center justify-between px-3 py-2"
              >
                <dt className="text-slate-500">{attr.key}</dt>
                <dd className="font-semibold text-slate-900">{attr.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Outcome Footer */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <ShieldCheck className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {current.outcomeBadge}
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            {current.outcomeDetail}
          </p>
        </div>
      </div>
    </div>
  );
}
