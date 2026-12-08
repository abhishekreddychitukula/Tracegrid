import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Eye,
  HandHelping,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '@shared/categories.config';
import type { AuditLog, MatchResult, Report, Sighting } from '@shared/types';
import { useAuth } from '@/context/AuthContext';
import {
  fetchAuditLogsForReport,
  fetchMatchesForReport,
  fetchReportById,
  fetchSightingsForReport,
} from '@/services/firestore.service';
import {
  CategoryBadge,
  ReferenceTypeBadge,
  ReportTypeBadge,
  StatusBadge,
  UrgencyBadge,
} from '@/components/Badges';
import { ClaimModal } from '@/components/ClaimModal';
import { ReportsMapView } from '@/components/GoogleMapsWidgets';
import { MatchExplanationCard } from '@/components/MatchExplanationCard';
import { SightingModal } from '@/components/SightingModal';
import { EmptyState, LoadingState, ServiceNotice } from '@/components/States';

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [report, setReport] = useState<Report | null>(null);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sightingOpen, setSightingOpen] = useState(
    searchParams.get('action') === 'sighting',
  );
  const [claimOpen, setClaimOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError(null);
      try {
        const [rRes, sRes, mRes] = await Promise.allSettled([
          fetchReportById(id!),
          fetchSightingsForReport(id!),
          fetchMatchesForReport(id!),
        ]);
        if (!active) return;
        if (rRes.status === 'fulfilled') {
          setReport(rRes.value);
          if (rRes.value && user?.uid && rRes.value.reporterId === user.uid) {
            fetchAuditLogsForReport(rRes.value.id)
              .then((logs) => {
                if (active) setAuditLogs(logs);
              })
              .catch(() => {
                if (active) setAuditLogs([]);
              });
          }
        } else {
          setLoadError(
            rRes.reason instanceof Error
              ? rRes.reason.message
              : 'Failed to load report details.',
          );
        }
        if (sRes.status === 'fulfilled') setSightings(sRes.value);
        if (mRes.status === 'fulfilled') setMatches(mRes.value);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, user?.uid]);

  if (loading) {
    return <LoadingState label="Loading report details..." />;
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <ServiceNotice
          kind="warning"
          title="Could not load report from Firestore"
          message={`${loadError} Ensure Cloud Firestore is created and firestore.rules / firestore.indexes.json are deployed (npx firebase-tools deploy --only firestore).`}
        />
        <Link to="/explore" className="btn-secondary">
          Back to Explore
        </Link>
      </div>
    );
  }

  if (!report) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Report not found"
        description="This report may have been removed or is unavailable."
        action={
          <Link to="/explore" className="btn-primary">
            Back to Explore
          </Link>
        }
      />
    );
  }

  const categoryDef = CATEGORY_DEFINITIONS[report.category];
  const isOwner = user?.uid === report.reporterId;
  const isFoundReport = report.reportType === 'found';
  const isMissingOrLost =
    report.reportType === 'lost' ||
    report.reportType === 'missing' ||
    report.reportType === 'stolen';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/explore"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Explore
        </Link>

        {isOwner && (
          <Link to="/my-reports" className="btn-secondary text-xs">
            Manage Status &amp; Review Claims in My Reports &rarr;
          </Link>
        )}

        {!isOwner && report.status !== 'closed' && report.status !== 'recovered' && (
          <div className="flex flex-wrap gap-2.5">
            {isMissingOrLost && (
              <button
                type="button"
                onClick={() => setSightingOpen(true)}
                className="btn-primary"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Submit a Sighting
              </button>
            )}
            {(isFoundReport || report.category === 'belongings') && (
              <button
                type="button"
                onClick={() => setClaimOpen(true)}
                className={isFoundReport ? 'btn-primary' : 'btn-secondary'}
              >
                <HandHelping className="h-4 w-4" aria-hidden="true" />
                {isFoundReport ? 'I Found / Claim This Item' : 'I Found This Item'}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card overflow-hidden">
            {report.images.length > 0 && (
              <div className="grid grid-cols-1 gap-2 bg-slate-900 p-2 sm:grid-cols-2">
                {report.images.map((img, idx) => (
                  <div key={idx} className="relative aspect-[4/3] overflow-hidden rounded-lg">
                    <img
                      src={img.url}
                      alt={`${report.title} reference ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute left-2 top-2">
                      <ReferenceTypeBadge referenceType={img.referenceType} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryBadge category={report.category} />
                <ReportTypeBadge reportType={report.reportType} />
                <StatusBadge status={report.status} />
                <UrgencyBadge urgency={report.urgency} />
                {report.hasVerificationQuestions && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Private Verification Active ({report.verificationQuestionCount} Qs)
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold text-slate-900">{report.title}</h1>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {report.description}
              </p>

              <dl className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                {categoryDef.attributeFields.map((field) => {
                  const val = report.attributes[field.key];
                  if (!val) return null;
                  return (
                    <div key={field.key}>
                      <dt className="text-xs font-medium text-slate-500">{field.label}</dt>
                      <dd className="font-semibold text-slate-900">{val}</dd>
                    </div>
                  );
                })}
              </dl>

              {report.tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {report.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6 border-t border-slate-100 pt-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Approx. Location: <strong>{report.location.approximateLabel}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Reported Time: <strong>{new Date(report.incidentAt).toLocaleString()}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Related Sightings Timeline */}
          <section aria-labelledby="sightings-timeline-heading" className="card p-6">
            <h2 id="sightings-timeline-heading" className="text-lg font-bold text-slate-900">
              Community Sightings Timeline ({sightings.length})
            </h2>
            {sightings.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No community sightings submitted yet.
              </p>
            ) : (
              <ol className="mt-4 space-y-4 border-l-2 border-slate-200 pl-4">
                {sightings.map((s) => (
                  <li key={s.id} className="relative space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        Observed {new Date(s.observedAt).toLocaleString()}
                      </span>
                      {s.matchScore !== undefined && (
                        <span className="rounded-full bg-brand-100 px-2.5 py-0.5 font-semibold text-brand-800">
                          Match Score: {s.matchScore}/100
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700">{s.description}</p>
                    {s.matchExplanation && (
                      <p className="text-xs text-slate-600">
                        <strong>Evaluation:</strong> {s.matchExplanation}
                      </p>
                    )}
                    <p className="text-xs text-slate-500">
                      Location: {s.location.approximateLabel}
                    </p>
                    {s.images.length > 0 && (
                      <div className="flex gap-2 pt-1">
                        {s.images.map((img, i) => (
                          <img
                            key={i}
                            src={img.url}
                            alt="Sighting reference"
                            className="h-20 w-28 rounded-lg object-cover"
                          />
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Approximate Location &amp; Sighting Pins
            </h2>
            <ReportsMapView
              reports={[report]}
              sightings={sightings}
              heightClass="h-64"
            />
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="font-bold">Safety &amp; Verification Policy</p>
            <p className="mt-1">{categoryDef.safetyNotice}</p>
          </div>

          <section aria-labelledby="potential-matches-heading" className="space-y-3">
            <h2 id="potential-matches-heading" className="text-base font-bold text-slate-900">
              Potential Matches ({matches.length})
            </h2>
            {matches.length === 0 ? (
              <div className="card p-4 text-xs text-slate-500">
                No cross-report matches detected yet. Use AI Search to probe manually.
              </div>
            ) : (
              matches.map((m) => (
                <MatchExplanationCard key={m.targetReportId} match={m} />
              ))
            )}
          </section>

          {user?.uid === report.reporterId && auditLogs.length > 0 && (
            <section aria-labelledby="audit-trail-heading" className="card p-4">
              <h2
                id="audit-trail-heading"
                className="flex items-center gap-1.5 text-sm font-bold text-slate-900"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Verification &amp; Recovery Audit Trail
              </h2>
              <ol className="mt-3 space-y-2.5 text-xs">
                {auditLogs.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5"
                  >
                    <p className="font-medium text-slate-800">{entry.summary}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>

      <SightingModal
        report={report}
        open={sightingOpen}
        onClose={() => setSightingOpen(false)}
        onSubmitted={(newSighting) => {
          setSightings((prev) => [newSighting, ...prev]);
          setReport((prev) =>
            prev ? { ...prev, sightingsCount: prev.sightingsCount + 1 } : prev,
          );
        }}
      />

      <ClaimModal
        report={report}
        open={claimOpen}
        onClose={() => setClaimOpen(false)}
        onSubmitted={() => {
          setReport((prev) =>
            prev ? { ...prev, status: 'claim_pending' } : prev,
          );
        }}
      />
    </div>
  );
}
