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
    num: '1',
    title: 'Structured Intake',
    detail:
      'Submit an actual photograph, AI-generated reference, or rough sketch with mandatory category attributes and location.',
  },
  {
    num: '2',
    title: 'Attribute Extraction',
    detail:
      'Server-side Gemini converts visual and text details into standardized attributes and privacy-sanitized public tags.',
  },
  {
    num: '3',
    title: 'Matching & Local Alerts',
    detail:
      'Belongings match privately across Lost/Found reports; missing/stolen vehicles and pets trigger geo-fenced sighting alerts.',
  },
  {
    num: '4',
    title: 'Ownership Verification',
    detail:
      'Claimants answer owner-defined private questions without seeing expected answers. Every decision records an audit trail.',
  },
];

export function LandingPage() {
  return (
    <div className="space-y-12 pb-12">
      {/* Clean Editorial Hero */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
              Built on Google Gemini, Firebase &amp; Google Maps Platform
            </p>

            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[42px]">
              One unified system to report, match, and verify lost belongings, vehicles, and pets.
            </h1>

            <p className="text-base leading-relaxed text-slate-600">
              TRACEGRID replaces fragmented lost-and-found posts with structured multimodal search,
              explainable match evidence, targeted community sightings, and owner-controlled
              verification.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/report" className="btn-primary px-5 py-2.5">
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Report an Item
              </Link>
              <Link to="/ai-search" className="btn-secondary px-5 py-2.5">
                <Sparkles className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Find with AI
              </Link>
              <Link
                to="/explore"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-700 hover:text-brand-700"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Browse Feed
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:grid-cols-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Photo, AI Ref &amp; Sketch Intake</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Private Q&amp;A Verification</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Approximate Privacy Grid</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroRecoverySimulator />
          </div>
        </div>
      </section>

      {/* Clean 4-Step Process */}
      <section aria-labelledby="pipeline-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="pipeline-heading" className="font-display text-xl font-bold text-slate-900">
              How TRACEGRID Works
            </h2>
            <p className="text-sm text-slate-600">
              A single pipeline shared across all three recovery categories.
            </p>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
          >
            View Operations Dashboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((step) => (
            <div key={step.num} className="card p-5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-bold text-slate-800">
                {step.num}
              </span>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Three Categories */}
      <section aria-labelledby="categories-heading" className="space-y-4">
        <div>
          <h2 id="categories-heading" className="font-display text-xl font-bold text-slate-900">
            Supported Categories
          </h2>
          <p className="text-sm text-slate-600">
            Dynamic form fields, matching rules, and alert policies adjust automatically per category.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <Briefcase className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  Lost &bull; Found
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Personal Belongings</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Bags, electronics, wallets, and keys. Uses private AI matching across Lost and Found
                reports without broadcasting mass alerts.
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <Link
                to="/report?category=belongings"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
              >
                Report belonging
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <Car className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-800">
                  Missing &bull; Stolen &bull; Sighted
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Vehicles</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Motorcycles, cars, bicycles, and scooters. Stolen reports dispatch targeted regional
                alerts while keeping full registration numbers private.
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <Link
                to="/report?category=vehicles"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
              >
                Report vehicle
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-800">
                  <PawPrint className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  Missing &bull; Sighted
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Pets</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Dogs, cats, and companion animals. Nearby opted-in residents receive safe sighting
                requests with breed, coat, and collar matching.
              </p>
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <Link
                to="/report?category=pets"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
              >
                Report pet
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Safety Safeguards */}
      <section aria-labelledby="trust-heading" className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <GitCompare className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Explainable Evidence</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Every match shows matched attributes, distance, timing, and contradictions with explicit
            confidence limits.
          </p>
        </div>

        <div className="card p-5">
          <Lock className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Protected Verification</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Owner-defined expected answers stay locked in a private subcollection and are never sent
            to claimants.
          </p>
        </div>

        <div className="card p-5">
          <BellRing className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Scoped Alerts</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Geo-radius filtering, category subscriptions, deduplication, daily rate caps, and auto
            expiry when resolved.
          </p>
        </div>

        <div className="card p-5">
          <Eye className="h-4 w-4 text-brand-700" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Observation-Only Sightings</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Sightings represent observations rather than proof of theft or ownership, discouraging
            direct confrontation.
          </p>
        </div>
      </section>

      {/* Bottom Action Strip */}
      <section className="card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Explore active reports or search by photo and location
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Inspect approximate report and sighting locations on Google Maps or run a multimodal AI search.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/map" className="btn-secondary">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            Open Map
          </Link>
          <Link to="/ai-search" className="btn-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Find with AI
          </Link>
        </div>
      </section>
    </div>
  );
}
