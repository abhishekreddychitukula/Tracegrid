import React, { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  fetchVerificationQuestionsApi,
  submitClaimApi,
} from '@/services/api.service';
import { uploadImageToStorage } from '@/services/storage.service';
import type {
  Claim,
  GeoLocation,
  Report,
  VerificationQuestion,
} from '@shared/types';
import { MapLocationPicker } from './GoogleMapsWidgets';
import { ImageUploader, type StagedImage } from './ImageUploader';

export function ClaimModal({
  report,
  open,
  onClose,
  onSubmitted,
}: {
  report: Report;
  open: boolean;
  onClose: () => void;
  onSubmitted: (claim: Claim) => void;
}) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [questions, setQuestions] = useState<VerificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<StagedImage[]>([]);
  const [discoveryTime, setDiscoveryTime] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [location, setLocation] = useState<GeoLocation>({
    lat: report.location.lat,
    lng: report.location.lng,
    approximateLabel: report.location.approximateLabel,
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !report.hasVerificationQuestions) {
      setQuestions([]);
      return;
    }
    setLoadingQuestions(true);
    fetchVerificationQuestionsApi(report.id)
      .then((res) => setQuestions(res.questions))
      .catch(() => setQuestions([]))
      .finally(() => setLoadingQuestions(false));
  }, [open, report.id, report.hasVerificationQuestions]);

  if (!open) return null;

  const isFoundReport = report.reportType === 'found';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast({
        kind: 'error',
        title: 'Sign in required',
        description: 'Please sign in to submit a claim or recovery request.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const uploaded = await Promise.all(
        images.map((img) =>
          uploadImageToStorage('claims', user.uid, img.file, img.referenceType),
        ),
      );
      const { claim } = await submitClaimApi(report.id, {
        description,
        evidenceImages: uploaded,
        discoveryLocation: location,
        discoveryTime: new Date(discoveryTime).toISOString(),
        answers: questions.map((q) => ({
          questionId: q.id,
          prompt: q.prompt,
          answer: answers[q.id] || '',
        })),
      });
      pushToast({
        kind: 'success',
        title: 'Claim submitted securely',
        description: 'The reporter has been notified to review your verification details.',
      });
      onSubmitted(claim);
      onClose();
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Claim submission failed',
        description: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="claim-modal-title" className="text-lg font-bold text-slate-900">
              {isFoundReport
                ? 'Claim Found Item'
                : 'I Found This / Submit Ownership Proof'}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Your verification answers and evidence are sent privately to the original reporter.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {loadingQuestions ? (
            <p className="text-xs text-slate-500">
              Loading owner verification questions securely...
            </p>
          ) : (
            questions.length > 0 && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Owner-Defined Ownership Verification Questions
                </div>
                <p className="text-xs text-emerald-800">
                  Answer these private questions set by the original reporter. Expected answers are
                  never disclosed.
                </p>
                {questions.map((q, idx) => (
                  <div key={q.id}>
                    <label
                      htmlFor={`vq-${q.id}`}
                      className="block text-xs font-semibold text-slate-800"
                    >
                      {idx + 1}. {q.prompt}
                    </label>
                    {q.hint && (
                      <p className="text-[11px] text-slate-500">Hint: {q.hint}</p>
                    )}
                    <input
                      id={`vq-${q.id}`}
                      type="text"
                      required
                      value={answers[q.id] || ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      className="input-field mt-1"
                    />
                  </div>
                ))}
              </div>
            )
          )}

          <div>
            <label
              htmlFor="claim-desc"
              className="block text-sm font-medium text-slate-700"
            >
              {isFoundReport
                ? 'Describe hidden details or proof of ownership'
                : 'Describe how and where you found this item'}
            </label>
            <textarea
              id="claim-desc"
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include identifying marks, contents, purchase details, or recovery instructions..."
              className="input-field mt-1"
            />
          </div>

          <div>
            <label
              htmlFor="claim-time"
              className="block text-sm font-medium text-slate-700"
            >
              {isFoundReport ? 'Estimated Loss Date & Time' : 'Discovery Date & Time'}
            </label>
            <input
              id="claim-time"
              type="datetime-local"
              required
              value={discoveryTime}
              onChange={(e) => setDiscoveryTime(e.target.value)}
              className="input-field mt-1"
            />
          </div>

          <MapLocationPicker
            value={location}
            onChange={setLocation}
            label={isFoundReport ? 'Where you lost it' : 'Where you found it'}
            required
          />

          <ImageUploader images={images} onChange={setImages} maxImages={2} />

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting Claim...' : 'Submit Claim'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
