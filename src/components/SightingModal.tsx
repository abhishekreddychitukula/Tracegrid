import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { submitSightingApi } from '@/services/api.service';
import { uploadImageToStorage } from '@/services/storage.service';
import type { GeoLocation, Report, Sighting } from '@shared/types';
import { MapLocationPicker } from './GoogleMapsWidgets';
import { ImageUploader, type StagedImage } from './ImageUploader';

export function SightingModal({
  report,
  open,
  onClose,
  onSubmitted,
}: {
  report: Report;
  open: boolean;
  onClose: () => void;
  onSubmitted: (sighting: Sighting) => void;
}) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<StagedImage[]>([]);
  const [observedAt, setObservedAt] = useState(
    new Date().toISOString().slice(0, 16),
  );
  const [location, setLocation] = useState<GeoLocation>({
    lat: report.location.lat,
    lng: report.location.lng,
    approximateLabel: report.location.approximateLabel,
  });
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast({
        kind: 'error',
        title: 'Sign in required',
        description: 'Please sign in to submit a sighting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const uploaded = await Promise.all(
        images.map((img) =>
          uploadImageToStorage('sightings', user.uid, img.file, img.referenceType),
        ),
      );
      const first = images[0];
      const { sighting } = await submitSightingApi(report.id, {
        description,
        images: uploaded,
        location,
        observedAt: new Date(observedAt).toISOString(),
        imageBase64: first?.base64,
        mimeType: first?.mimeType,
      });
      pushToast({
        kind: 'success',
        title: 'Sighting submitted',
        description:
          sighting.matchScore !== undefined
            ? `AI & matching score: ${sighting.matchScore}/100. Original reporter notified.`
            : 'Original reporter has been notified.',
      });
      onSubmitted(sighting);
      onClose();
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not submit sighting',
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
      aria-labelledby="sighting-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="sighting-modal-title" className="text-lg font-bold text-slate-900">
              Submit a Community Sighting
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              For: <span className="font-semibold">{report.title}</span>. Observations are
              analysed safely and shared privately with the reporter. Do not confront anyone.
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
          <div>
            <label
              htmlFor="sighting-desc"
              className="block text-sm font-medium text-slate-700"
            >
              What did you observe?
            </label>
            <textarea
              id="sighting-desc"
              required
              minLength={5}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe colour, direction of travel, condition, collar/markings, or where it was parked/seen..."
              className="input-field mt-1"
            />
          </div>

          <div>
            <label
              htmlFor="sighting-time"
              className="block text-sm font-medium text-slate-700"
            >
              Observation Date &amp; Time
            </label>
            <input
              id="sighting-time"
              type="datetime-local"
              required
              value={observedAt}
              onChange={(e) => setObservedAt(e.target.value)}
              className="input-field mt-1"
            />
          </div>

          <MapLocationPicker
            value={location}
            onChange={setLocation}
            label="Observation Location"
            required
          />

          <ImageUploader images={images} onChange={setImages} maxImages={2} />

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Submitting & Analysing...' : 'Submit Sighting'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
