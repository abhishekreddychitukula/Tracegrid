import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Car,
  CheckCircle2,
  Compass,
  Eye,
  FilePlus2,
  GitCompare,
  Lock,
  MapPin,
  PawPrint,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HeroRecoverySimulator } from '@/components/HeroRecoverySimulator';

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Multimodal Intake',
    detail:
      'Report with an actual photo, AI-generated reference image, or rough sketch — with mandatory disclosure of reference type.',
  },
  {
    num: '02',
    title: 'Gemini Extraction',
    detail:
      'Server-side Gemini converts visual & text cues into category-specific structured attributes and sanitized public tags.',
  },
  {
    num: '03',
    title: 'Explainable Matching & Alerts',
    detail:
      'Deterministic spatial-temporal matching for belongings; geo-fenced sighting alerts for missing/stolen vehicles and pets.',
  },
  {
    num: '04',
    title: 'Private Verification',
    detail:
      'Claimants answer owner-defined secret questions without ever seeing expected answers. Every decision writes an audit log.',
  },
];

export function LandingPage() {
  return (
    <div className="space-y-14 pb-12">
      {/* Editorial Asymmetric Hero */}
      <section className="pt-2 lg:pt-6">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#DCDAD3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111315] shadow-sm">
              <span className="h-2 w-2 rounded-full bg-brand-600" aria-hidden="true" />
              Unified Civic Recovery Network &bull; Gemini + Maps + Firebase
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-[#111315] sm:text-5xl">
              Recover what matters with{' '}
              <span className="text-brand-700">verifiable evidence</span>.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#525866] sm:text-lg">
              TRACEGRID unifies lost <strong>personal belongings</strong>, stolen or missing{' '}
              <strong>vehicles</strong>, and missing <strong>pets</strong> into one intelligent
              platform—combining sketch-to-attribute AI search, targeted local sighting alerts, and
              owner-controlled verification.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/report" className="btn-primary px-5 py-3 text-sm">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Report Something
              </Link>
              <Link to="/ai-search" className="btn-accent px-5 py-3 text-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Find with AI
              </Link>
              <Link
                to="/explore"
                className="btn-secondary px-4 py-3 text-sm"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Explore Feed
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-[#E6E5E0] pt-5 text-xs text-[#525866] sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                <span>Photo, AI Ref &amp; Sketch Search</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                <span>Private Q&amp;A Ownership Lock</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-brand-700" aria-hidden="true" />
                <span>~275m Approximate Grid</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroRecoverySimulator />
          </div>
        </div>
      </section>

      {/* 4-Stage Dark Pipeline Showcase */}
      <section
        aria-labelledby="pipeline-heading"
        className="rounded-2xl border border-[#262A30] bg-[#111315] p-6 text-white sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-teal-400">
              End-to-End Architecture
            </p>
            <h2 id="pipeline-heading" className="mt-1 font-display text-2xl font-bold">
              From rough sketch or sighting to verified handoff
            </h2>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300 hover:text-teal-200"
          >
            Open Live Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-5"
            >
              <span className="font-mono text-xs font-semibold text-teal-400">
                {step.num}
              </span>
              <h3 className="mt-2 font-display text-base font-bold text-white">
                {step.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Three Categories, One System */}
      <section aria-labelledby="categories-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="categories-heading" className="font-display text-2xl font-bold text-[#111315]">
              Three Categories, One Shared Intelligence Engine
            </h2>
            <p className="mt-1 text-sm text-[#525866]">
              Report types, attribute schemas, matching weights, and alert policies adapt dynamically.
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
          >
            Browse all categories
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="card flex flex-col justify-between p-6 transition hover:border-[#BDBAB0]">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-[#111315]">
                  <Briefcase className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                  Lost &bull; Found
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#111315]">
                Personal Belongings
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                Backpacks, laptops, wallets, and keys. Uses quiet AI matching against compatible
                Lost/Found reports plus private Q&amp;A verification instead of mass alerts.
              </p>
            </div>
            <div className="mt-6 border-t border-[#E6E5E0] pt-4">
              <Link
                to="/report?category=belongings"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315] hover:text-brand-700"
              >
                Report lost or found item
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-6 transition hover:border-[#BDBAB0]">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                  <Car className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-rose-800">
                  Missing &bull; Stolen &bull; Sighted
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#111315]">
                Vehicles
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                Motorcycles, cars, bicycles, and scooters. Stolen reports trigger critical
                geo-targeted community sighting alerts while redacting full registration numbers.
              </p>
            </div>
            <div className="mt-6 border-t border-[#E6E5E0] pt-4">
              <Link
                to="/report?category=vehicles"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315] hover:text-brand-700"
              >
                Report missing or stolen vehicle
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-6 transition hover:border-[#BDBAB0]">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <PawPrint className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-brand-800">
                  Missing &bull; Sighted
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-bold text-[#111315]">
                Pets
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#525866]">
                Dogs, cats, and companion animals. Nearby opted-in residents receive safe sighting
                requests with Gemini coat, breed, and marking evaluation.
              </p>
            </div>
            <div className="mt-6 border-t border-[#E6E5E0] pt-4">
              <Link
                to="/report?category=pets"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315] hover:text-brand-700"
              >
                Report missing or sighted pet
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Safety, Explainability & Privacy Guarantees */}
      <section aria-labelledby="trust-heading" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <GitCompare className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-[#111315]">Explainable Evidence</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#525866]">
            Every candidate score itemizes matched attributes, distance, chronology, and
            contradictions — never an opaque number.
          </p>
        </div>

        <div className="card p-5">
          <Lock className="h-5 w-5 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-[#111315]">Hidden Answer Isolation</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#525866]">
            Expected verification answers stay locked in a restricted subcollection and are never
            returned to claimants.
          </p>
        </div>

        <div className="card p-5">
          <BellRing className="h-5 w-5 text-amber-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-[#111315]">Anti-Spam Targeted Alerts</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#525866]">
            Geo-radius filtering, category subscriptions, deduplication, daily rate caps, and auto
            expiry on recovery.
          </p>
        </div>

        <div className="card p-5">
          <Eye className="h-5 w-5 text-[#111315]" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-[#111315]">Non-Confrontation Policy</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#525866]">
            Sightings are treated strictly as observations, never proof of theft, discouraging
            vigilante intervention.
          </p>
        </div>
      </section>

      {/* Bottom Action Bar */}
      <section className="card flex flex-col items-start justify-between gap-4 bg-white p-6 sm:flex-row sm:items-center sm:p-8">
        <div>
          <h2 className="font-display text-xl font-bold text-[#111315]">
            Ready to search or report on the unified network?
          </h2>
          <p className="mt-1 text-sm text-[#525866]">
            Inspect live geographic pins on Google Maps or run a multimodal Gemini search in seconds.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/map" className="btn-secondary">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Open Live Map
          </Link>
          <Link to="/ai-search" className="btn-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Launch AI Search
          </Link>
        </div>
      </section>
    </div>
  );
}
