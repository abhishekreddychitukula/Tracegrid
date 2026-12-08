import React, { useState } from 'react';
import { Briefcase, Car, PawPrint, Search, Sparkles } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '@shared/categories.config';
import type {
  GeoLocation,
  ImageAnalysisResult,
  MatchResult,
  ReportCategory,
} from '@shared/types';
import { runAiSearchApi } from '@/services/api.service';
import { useToast } from '@/context/ToastContext';
import { MapLocationPicker } from '@/components/GoogleMapsWidgets';
import { ImageUploader, type StagedImage } from '@/components/ImageUploader';
import { MatchExplanationCard } from '@/components/MatchExplanationCard';
import { EmptyState } from '@/components/States';

export function AiSearchPage() {
  const { pushToast } = useToast();
  const [category, setCategory] = useState<ReportCategory>('belongings');
  const [images, setImages] = useState<StagedImage[]>([]);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<GeoLocation>({
    lat: 12.9716,
    lng: 77.5946,
    approximateLabel: '',
  });
  const [approxDateTime, setApproxDateTime] = useState('');
  const [searching, setSearching] = useState(false);
  const [analysis, setAnalysis] = useState<ImageAnalysisResult | null>(null);
  const [results, setResults] = useState<MatchResult[] | null>(null);
  const [evaluatedCount, setEvaluatedCount] = useState(0);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (images.length === 0 && description.trim().length < 3) {
      pushToast({
        kind: 'error',
        title: 'Provide a visual reference or description',
        description: 'Upload a photo/sketch or describe what you are looking for.',
      });
      return;
    }

    if (location.approximateLabel.trim().length < 2) {
      pushToast({
        kind: 'error',
        title: 'Location is required',
        description: 'Please enter an approximate neighborhood, landmark, or city.',
      });
      return;
    }

    setSearching(true);
    try {
      const primaryImg = images[0];
      const res = await runAiSearchApi({
        category,
        referenceType: primaryImg?.referenceType ?? 'actual_photo',
        imageBase64: primaryImg?.base64,
        mimeType: primaryImg?.mimeType,
        description: description.trim() || undefined,
        city: location.approximateLabel.trim(),
        lat: location.lat,
        lng: location.lng,
        incidentAt: approxDateTime
          ? new Date(approxDateTime).toISOString()
          : undefined,
      });
      setAnalysis(res.analysis);
      setResults(res.results);
      setEvaluatedCount(res.evaluatedCount);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'AI Search failed',
        description: err instanceof Error ? err.message : 'Unable to execute AI search',
      });
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Find with AI (Multimodal Search)</h1>
        <p className="text-sm text-slate-600">
          Option 1 — Upload a real photograph, AI-generated reference image, or rough sketch.
          Gemini extracts structured attributes and our matching engine ranks compatible reports
          with transparent evidence.
        </p>
      </div>

      <form onSubmit={handleSearch} className="card space-y-6 p-6">
        <div>
          <span className="block text-sm font-semibold text-slate-800">
            1. Select Category to Search
          </span>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(['belongings', 'vehicles', 'pets'] as ReportCategory[]).map((cat) => {
              const Icon =
                cat === 'belongings' ? Briefcase : cat === 'vehicles' ? Car : PawPrint;
              const selected = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${selected ? 'text-brand-600' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {CATEGORY_DEFINITIONS[cat].label}
                    </p>
                    <p className="text-xs text-slate-500">
                      {CATEGORY_DEFINITIONS[cat].shortLabel} matching rules
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-semibold text-slate-800">
            2. Upload Reference Photo, AI Image, or Rough Sketch
          </span>
          <div className="mt-2">
            <ImageUploader images={images} onChange={setImages} maxImages={1} />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="ai-search-desc"
              className="block text-sm font-semibold text-slate-800"
            >
              3. Optional Description or Distinctive Details
            </label>
            <textarea
              id="ai-search-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Navy blue canvas backpack with yellow zipper pull near Metro Station"
              className="input-field mt-1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <MapLocationPicker
                value={location}
                onChange={setLocation}
                label="4. Search Area / Approximate Location"
                required
              />
            </div>

            <div>
              <label
                htmlFor="ai-search-datetime"
                className="block text-sm font-medium text-slate-700"
              >
                5. Approximate Date &amp; Time (Optional)
              </label>
              <input
                id="ai-search-datetime"
                type="datetime-local"
                value={approxDateTime}
                onChange={(e) => setApproxDateTime(e.target.value)}
                className="input-field mt-1"
              />
              <p className="mt-1 text-xs text-slate-500">
                Helps prioritise reports from a similar timeframe.
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={searching} className="btn-primary px-6">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {searching ? 'Analysing & Matching...' : 'Find with AI'}
          </button>
        </div>
      </form>

      {analysis && (
        <section aria-labelledby="gemini-extracted-heading" className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="gemini-extracted-heading"
              className="flex items-center gap-2 text-base font-bold text-slate-900"
            >
              <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
              Gemini Extracted Search Attributes
            </h2>
            {analysis.cached && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                Cached Analysis
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-slate-700">{analysis.summary}</p>

          <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-3">
            {Object.entries(analysis.attributes)
              .filter(([, v]) => Boolean(v))
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="font-medium text-slate-500">{k}</dt>
                  <dd className="font-semibold text-slate-900">{v}</dd>
                </div>
              ))}
          </dl>

          {analysis.suggestedTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {analysis.suggestedTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-slate-500">{analysis.confidenceNote}</p>
        </section>
      )}

      {results !== null && (
        <section aria-labelledby="ai-results-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 id="ai-results-heading" className="text-lg font-bold text-slate-900">
              Ranked Candidate Matches ({results.length})
            </h2>
            <span className="text-xs text-slate-500">
              Evaluated {evaluatedCount} active {category} report(s)
            </span>
          </div>

          {results.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No strong matches found yet"
              description="Publish a report with your reference image so TRACEGRID can automatically notify you when a matching item or sighting appears."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {results.map((match) => (
                <MatchExplanationCard key={match.targetReportId} match={match} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
