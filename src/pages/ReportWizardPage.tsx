import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  Car,
  CheckCircle2,
  PawPrint,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  REPORT_TYPE_LABELS,
  isCommunityAlertReport,
} from '@shared/categories.config';
import { createReportSchema } from '@shared/reportValidation.schema';
import { containsPrivateIdentifier, sanitizeTags } from '@shared/tagSanitizer';
import type {
  GeoLocation,
  ReportAttributes,
  ReportCategory,
  ReportType,
  UrgencyLevel,
  VerificationQuestionWithAnswer,
} from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { analyzeImageApi, createReportApi } from '@/services/api.service';
import { uploadImageToStorage } from '@/services/storage.service';
import { MapLocationPicker } from '@/components/GoogleMapsWidgets';
import { ImageUploader, type StagedImage } from '@/components/ImageUploader';
import { ServiceNotice } from '@/components/States';

export function ReportWizardPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialCategoryParam = searchParams.get('category');
  const initialCategory: ReportCategory =
    initialCategoryParam === 'vehicles' || initialCategoryParam === 'pets'
      ? initialCategoryParam
      : 'belongings';
  const initialDefaultType =
    CATEGORY_DEFINITIONS[initialCategory].validReportTypes[0];

  const [category, setCategory] = useState<ReportCategory>(initialCategory);
  const [reportType, setReportType] = useState<ReportType>(initialDefaultType);
  const [urgency, setUrgency] = useState<UrgencyLevel>(
    CATEGORY_DEFINITIONS[initialCategory].defaultUrgencyByType[
      initialDefaultType
    ] ?? 'normal',
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attributes, setAttributes] = useState<ReportAttributes>({});
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [images, setImages] = useState<StagedImage[]>([]);
  const [incidentAt, setIncidentAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [location, setLocation] = useState<GeoLocation>({
    lat: 12.9716,
    lng: 77.5946,
    approximateLabel: '',
    radiusKm: 5,
  });

  const [verificationQuestions, setVerificationQuestions] = useState<
    VerificationQuestionWithAnswer[]
  >([]);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const categoryDef = CATEGORY_DEFINITIONS[category];
  const supportsVerification =
    categoryDef.supportsVerificationQuestionsFor.includes(reportType);
  const triggersCommunityAlert = isCommunityAlertReport(category, reportType);

  const handleCategoryChange = (nextCategory: ReportCategory) => {
    setCategory(nextCategory);
    const nextDef = CATEGORY_DEFINITIONS[nextCategory];
    const defaultType = nextDef.validReportTypes[0];
    setReportType(defaultType);
    setUrgency(nextDef.defaultUrgencyByType[defaultType] ?? 'normal');
    setAttributes({});
    setLocation((prev) => ({ ...prev, radiusKm: nextDef.defaultAlertRadiusKm }));
    if (!nextDef.supportsVerificationQuestionsFor.includes(defaultType)) {
      setVerificationQuestions([]);
    }
  };

  const handleReportTypeChange = (nextType: ReportType) => {
    setReportType(nextType);
    setUrgency(categoryDef.defaultUrgencyByType[nextType] ?? 'normal');
    if (!categoryDef.supportsVerificationQuestionsFor.includes(nextType)) {
      setVerificationQuestions([]);
    }
  };

  const addTag = () => {
    const raw = tagInput.trim();
    if (!raw) return;
    if (containsPrivateIdentifier(raw)) {
      pushToast({
        kind: 'error',
        title: 'Private details blocked from public tags',
        description:
          'Phone numbers, emails, IDs, or full license plates cannot be added to public tags.',
      });
      return;
    }
    const { tags: clean } = sanitizeTags([...tags, raw]);
    setTags(clean);
    setTagInput('');
  };

  const removeTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const addVerificationQuestion = (prompt = '') => {
    if (verificationQuestions.length >= 5) return;
    setVerificationQuestions((prev) => [
      ...prev,
      {
        id: `vq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        prompt,
        expectedAnswer: '',
      },
    ]);
  };

  const handleAnalyzeWithGemini = async () => {
    if (!user) {
      pushToast({
        kind: 'error',
        title: 'Sign in required',
        description: 'Please sign in to run Gemini image analysis.',
      });
      return;
    }
    const primaryImage = images[0];
    if (!primaryImage && description.trim().length < 10) {
      pushToast({
        kind: 'error',
        title: 'Add an image or description first',
        description: 'Upload a photo/sketch or enter at least 10 characters of description.',
      });
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeImageApi({
        category,
        referenceType: primaryImage?.referenceType ?? 'actual_photo',
        imageBase64: primaryImage?.base64,
        mimeType: primaryImage?.mimeType,
        userDescription: description.trim() || undefined,
      });

      setAttributes((prev) => ({ ...prev, ...result.attributes }));
      if (!description.trim()) {
        setDescription(result.summary);
      }
      const { tags: mergedTags } = sanitizeTags([...tags, ...result.suggestedTags]);
      setTags(mergedTags);
      setAiNote(result.confidenceNote);

      if (
        supportsVerification &&
        verificationQuestions.length === 0 &&
        result.suggestedVerificationQuestions.length > 0
      ) {
        setVerificationQuestions(
          result.suggestedVerificationQuestions.slice(0, 2).map((q, i) => ({
            id: `vq_ai_${Date.now()}_${i}`,
            prompt: q,
            expectedAnswer: '',
          })),
        );
      }

      pushToast({
        kind: 'success',
        title: result.cached
          ? 'Gemini analysis loaded from cache'
          : 'Gemini attributes & tags extracted',
        description: 'Review and edit the extracted fields and tags below.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Gemini analysis unavailable',
        description: err instanceof Error ? err.message : 'Manual entry remains available.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const validationPreview = useMemo(() => {
    return createReportSchema.safeParse({
      category,
      reportType,
      urgency,
      title,
      description,
      tags,
      attributes,
      images: images.map((i) => ({
        url: 'pending-upload',
        referenceType: i.referenceType,
      })),
      location,
      incidentAt: new Date(incidentAt).toISOString(),
      verificationQuestions,
    });
  }, [
    category,
    reportType,
    urgency,
    title,
    description,
    tags,
    attributes,
    images,
    location,
    incidentAt,
    verificationQuestions,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors([]);

    if (!user) {
      pushToast({
        kind: 'error',
        title: 'Authentication required',
        description: 'Sign in before publishing a report.',
      });
      navigate('/auth', { state: { from: '/report' } });
      return;
    }

    if (!validationPreview.success) {
      const errs = validationPreview.error.issues.map(
        (issue) => `${issue.path.join('.') || 'Form'}: ${issue.message}`,
      );
      setFormErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const uploadedImages = await Promise.all(
        images.map((img) =>
          uploadImageToStorage('reports', user.uid, img.file, img.referenceType),
        ),
      );

      const res = await createReportApi({
        category,
        reportType,
        urgency: reportType === 'stolen' ? 'critical' : urgency,
        title: title.trim(),
        description: description.trim(),
        tags,
        attributes,
        images: uploadedImages,
        location,
        incidentAt: new Date(incidentAt).toISOString(),
        verificationQuestions: supportsVerification ? verificationQuestions : [],
      });

      const summaryParts: string[] = [];
      if (res.matchesFound > 0) {
        summaryParts.push(`${res.matchesFound} candidate match(es) detected`);
      }
      if (res.notifiedAlertUsers > 0) {
        summaryParts.push(
          `Targeted alert sent to ${res.notifiedAlertUsers} local opted-in member(s)`,
        );
      }

      pushToast({
        kind: 'success',
        title: 'Report published successfully',
        description:
          summaryParts.length > 0
            ? summaryParts.join(' • ')
            : 'Your report is now active on TRACEGRID.',
      });
      navigate(`/reports/${res.report.id}`);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not publish report',
        description: err instanceof Error ? err.message : 'Submission error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Create Unified Recovery Report
        </h1>
        <p className="text-sm text-slate-600">
          One intelligent workflow adapts automatically to belongings, vehicles, and pets.{' '}
          <span className="font-medium text-slate-700">
            Fields marked with <span className="text-rose-600">*</span> are mandatory.
          </span>
        </p>
      </div>

      {!user && (
        <ServiceNotice
          kind="warning"
          title="Sign in required to publish reports"
          message="You can preview the dynamic wizard below. Sign in via Firebase Auth to upload images, run Gemini analysis, and publish."
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Category & Report Type */}
        <section aria-labelledby="step1-heading" className="card space-y-5 p-6">
          <h2 id="step1-heading" className="text-base font-bold text-slate-900">
            1. Category &amp; Report Classification{' '}
            <span className="text-rose-600" aria-hidden="true">
              *
            </span>
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(['belongings', 'vehicles', 'pets'] as ReportCategory[]).map((cat) => {
              const Icon =
                cat === 'belongings' ? Briefcase : cat === 'vehicles' ? Car : PawPrint;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
                    active
                      ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      active ? 'text-brand-600' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {CATEGORY_DEFINITIONS[cat].label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {CATEGORY_DEFINITIONS[cat].description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-sm font-medium text-slate-700">
                Report Type
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {categoryDef.validReportTypes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleReportTypeChange(t)}
                    className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                      reportType === t
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {REPORT_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="urgency-select"
                className="block text-sm font-medium text-slate-700"
              >
                Urgency Level
              </label>
              <select
                id="urgency-select"
                value={reportType === 'stolen' ? 'critical' : urgency}
                disabled={reportType === 'stolen'}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="input-field mt-2"
              >
                <option value="normal">Normal (Standard Matching)</option>
                <option value="high">High Priority</option>
                <option value="critical">Critical / Urgent Community Alert</option>
              </select>
              {reportType === 'stolen' && (
                <p className="mt-1 text-xs font-medium text-rose-700">
                  Stolen vehicle reports are automatically marked Critical.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
            <p className="font-semibold text-slate-900">
              {triggersCommunityAlert
                ? 'Community Alert Workflow Active:'
                : 'Intelligent Private Matching Active:'}
            </p>
            <p className="mt-0.5">
              {triggersCommunityAlert
                ? 'This report will generate a targeted community sighting alert for opted-in members in the surrounding area. Never expose exact private addresses or full license plates.'
                : 'Ordinary belongings use private AI matching against compatible Lost/Found reports instead of mass community broadcasts.'}
            </p>
          </div>
        </section>

        {/* Step 2: Visual Upload + Gemini Extraction */}
        <section aria-labelledby="step2-heading" className="card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="step2-heading" className="text-base font-bold text-slate-900">
                2. Visual Reference &amp; Gemini Analysis
              </h2>
              <p className="text-xs text-slate-600">
                Upload real photos, AI-generated references, or draw a rough sketch.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAnalyzeWithGemini}
              disabled={analyzing}
              className="btn-primary"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {analyzing ? 'Analysing with Gemini...' : 'Analyse with Gemini'}
            </button>
          </div>

          <ImageUploader images={images} onChange={setImages} maxImages={4} />

          {aiNote && (
            <div className="rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-xs text-brand-900">
              <strong>Gemini Note:</strong> {aiNote}
            </div>
          )}
        </section>

        {/* Step 3: Core Details & Dynamic Category Attributes */}
        <section aria-labelledby="step3-heading" className="card space-y-5 p-6">
          <h2 id="step3-heading" className="text-base font-bold text-slate-900">
            3. Description, {categoryDef.shortLabel} Attributes &amp; Tags
          </h2>

          <div>
            <label htmlFor="report-title" className="block text-sm font-medium text-slate-700">
              Report Title
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="report-title"
              type="text"
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === 'belongings'
                  ? 'e.g., Navy Canvas Backpack with Laptop Sleeve'
                  : category === 'vehicles'
                    ? 'e.g., Matte Grey Yamaha MT-07 Motorcycle'
                    : 'e.g., Golden Retriever with Blue Nylon Collar'
              }
              className="input-field mt-1"
            />
          </div>

          <div>
            <label
              htmlFor="report-description"
              className="block text-sm font-medium text-slate-700"
            >
              Public Description
              <span className="ml-0.5 text-rose-600" aria-hidden="true">
                *
              </span>
            </label>
            <textarea
              id="report-description"
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe visible characteristics, circumstances, and safe recovery context. Do not include private IDs or full license plate numbers."
              className="input-field mt-1"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {categoryDef.attributeFields.map((field) => (
              <div key={field.key}>
                <label
                  htmlFor={`attr-${field.key}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  {field.label}
                  {field.required && (
                    <span className="ml-0.5 text-rose-600" aria-hidden="true">
                      *
                    </span>
                  )}
                </label>
                {field.type === 'select' && field.options ? (
                  <select
                    id={`attr-${field.key}`}
                    required={Boolean(field.required)}
                    value={attributes[field.key] || ''}
                    onChange={(e) =>
                      setAttributes((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="input-field mt-1"
                  >
                    <option value="">Select {field.label}</option>
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={`attr-${field.key}`}
                    type="text"
                    required={Boolean(field.required)}
                    value={attributes[field.key] || ''}
                    onChange={(e) =>
                      setAttributes((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className="input-field mt-1"
                  />
                )}
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="tag-input" className="block text-sm font-medium text-slate-700">
              Public Search Tags (Editable — Private IDs Automatically Blocked)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="tag-input"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add a tag and press Enter (e.g., yellow-zipper)"
                className="input-field flex-1"
              />
              <button type="button" onClick={addTag} className="btn-secondary">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Step 4: Location & Date/Time */}
        <section aria-labelledby="step4-heading" className="card space-y-5 p-6">
          <h2 id="step4-heading" className="text-base font-bold text-slate-900">
            4. Approximate Location &amp; Time
          </h2>

          <MapLocationPicker
            value={location}
            onChange={setLocation}
            label="Approximate Neighborhood / Landmark"
            required
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="incident-time"
                className="block text-sm font-medium text-slate-700"
              >
                Date &amp; Time of Incident / Sighting
                <span className="ml-0.5 text-rose-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="incident-time"
                type="datetime-local"
                required
                value={incidentAt}
                onChange={(e) => setIncidentAt(e.target.value)}
                className="input-field mt-1"
              />
            </div>

            {triggersCommunityAlert && (
              <div>
                <label
                  htmlFor="alert-radius"
                  className="block text-sm font-medium text-slate-700"
                >
                  Community Alert Radius (km)
                </label>
                <input
                  id="alert-radius"
                  type="number"
                  min={1}
                  max={100}
                  value={location.radiusKm ?? categoryDef.defaultAlertRadiusKm}
                  onChange={(e) =>
                    setLocation((prev) => ({
                      ...prev,
                      radiusKm: Number(e.target.value) || 10,
                    }))
                  }
                  className="input-field mt-1"
                />
              </div>
            )}
          </div>
        </section>

        {/* Step 5: Owner-Defined Private Verification */}
        {supportsVerification && (
          <section aria-labelledby="step5-heading" className="card space-y-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="step5-heading"
                  className="flex items-center gap-2 text-base font-bold text-slate-900"
                >
                  <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  5. Private Ownership Verification Questions (Optional)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Expected answers are stored privately and NEVER shown to claimants or the
                  public. Claimants only see the question prompt.
                </p>
              </div>
              <button
                type="button"
                onClick={() => addVerificationQuestion()}
                disabled={verificationQuestions.length >= 5}
                className="btn-secondary text-xs"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add Question
              </button>
            </div>

            {verificationQuestions.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">Quick-add examples:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categoryDef.verificationExamples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => addVerificationQuestion(ex)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-left text-[11px] hover:border-brand-400"
                    >
                      + {ex}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {verificationQuestions.map((vq, idx) => (
              <div
                key={vq.id}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Question {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setVerificationQuestions((prev) =>
                        prev.filter((q) => q.id !== vq.id),
                      )
                    }
                    aria-label="Remove verification question"
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={vq.prompt}
                  onChange={(e) =>
                    setVerificationQuestions((prev) =>
                      prev.map((q) =>
                        q.id === vq.id ? { ...q, prompt: e.target.value } : q,
                      ),
                    )
                  }
                  placeholder="Question shown to claimant (e.g., What item is in the hidden inner pocket?)"
                  className="input-field"
                />
                <input
                  type="text"
                  required
                  value={vq.expectedAnswer}
                  onChange={(e) =>
                    setVerificationQuestions((prev) =>
                      prev.map((q) =>
                        q.id === vq.id ? { ...q, expectedAnswer: e.target.value } : q,
                      ),
                    )
                  }
                  placeholder="Private expected answer (never exposed publicly)"
                  className="input-field"
                />
              </div>
            ))}
          </section>
        )}

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>{categoryDef.safetyNotice}</p>
        </div>

        {formErrors.length > 0 && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <p className="font-bold">Please fix the following before publishing:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {formErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex items-center justify-end gap-3">
          <Link to="/explore" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary px-6">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Publishing & Matching...' : 'Publish Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
