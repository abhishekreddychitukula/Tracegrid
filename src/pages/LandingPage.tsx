import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Car,
  Compass,
  FilePlus2,
  GitCompare,
  MapPin,
  PawPrint,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export function LandingPage() {
  return (
    <div className="space-y-12 pb-10">
      <section className="rounded-2xl border border-slate-200 bg-white px-6 py-12 shadow-sm sm:px-10 lg:py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Powered by Google Gemini, Firebase &amp; Google Maps
          </span>

          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            One Unified Community Recovery Intelligence Network
          </h1>

          <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
            TRACEGRID connects lost and found <strong>personal belongings</strong>, missing or stolen{' '}
            <strong>vehicles</strong>, and missing <strong>pets</strong> through multimodal Gemini
            analysis, explainable matching, targeted local sighting alerts, and private
            owner-controlled verification.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link to="/report" className="btn-primary px-6 py-3 text-base">
              <FilePlus2 className="h-5 w-5" aria-hidden="true" />
              Report Something
            </Link>
            <Link to="/ai-search" className="btn-secondary px-6 py-3 text-base">
              <Sparkles className="h-5 w-5 text-brand-600" aria-hidden="true" />
              Find Something with AI
            </Link>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-brand-700"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              Browse Unified Feed
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="categories-heading" className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 id="categories-heading" className="text-xl font-bold text-slate-900">
              Three Recovery Categories, One Shared Engine
            </h2>
            <p className="text-sm text-slate-600">
              Dynamic form fields, matching weights, and notification rules adapt automatically.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Briefcase className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">Personal Belongings</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Lost &amp; Found reports for bags, electronics, keys, and wallets. Uses intelligent
              matching and private verification questions instead of mass alerts.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Car className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">Vehicles</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Missing, Stolen, and Sighted reports. Stolen vehicles dispatch urgent geo-targeted
              alerts while redacting private registration numbers.
            </p>
          </div>

          <div className="card p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <PawPrint className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900">Pets</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Missing and Sighted companion animals. Nearby opted-in users receive safe sighting
              requests with Gemini breed, colour, and marking analysis.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="differentiators-heading" className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <Sparkles className="h-5 w-5 text-brand-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Multimodal Search</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Upload real photos, AI reference images, or draw rough sketches. Gemini extracts
            structured attributes with explicit reference disclosure.
          </p>
        </div>

        <div className="card p-5">
          <BellRing className="h-5 w-5 text-amber-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Targeted Community Alerts</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Geo-fenced, category-subscribed alerts with rate limits, deduplication, expiry, and
            Firebase Cloud Messaging push support.
          </p>
        </div>

        <div className="card p-5">
          <GitCompare className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Explainable Matching</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Every candidate score exposes matched attributes, proximity, temporal checks, and
            contradictions — never opaque scores.
          </p>
        </div>

        <div className="card p-5">
          <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          <h3 className="mt-3 text-sm font-bold text-slate-900">Owner-Controlled Verification</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Reporters set private questions whose answers are never exposed to claimants. Claims
            follow an auditable review workflow.
          </p>
        </div>
      </section>

      <section className="card flex flex-col items-start justify-between gap-4 bg-slate-900 p-6 text-white sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-6 w-6 shrink-0 text-brand-400" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold">Explore Live Sightings &amp; Reports on Map</h2>
            <p className="mt-1 text-xs text-slate-300">
              Approximate public coordinates protect privacy while keeping local community sightings actionable.
            </p>
          </div>
        </div>
        <Link to="/map" className="btn-primary shrink-0">
          Open Recovery Map
        </Link>
      </section>
    </div>
  );
}
