import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import {
  reviewClaimApi,
  updateReportStatusApi,
} from '@/services/api.service';
import {
  fetchIncomingClaims,
  fetchMyReports,
  fetchSubmittedClaims,
} from '@/services/firestore.service';
import type { Claim, Report, ReportStatus } from '@shared/types';
import { ReportCard } from '@/components/ReportCard';
import { EmptyState, LoadingState, ServiceNotice } from '@/components/States';

export function MyReportsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [reports, setReports] = useState<Report[]>([]);
  const [incomingClaims, setIncomingClaims] = useState<Claim[]>([]);
  const [submittedClaims, setSubmittedClaims] = useState<Claim[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    Promise.allSettled([
      fetchMyReports(user.uid),
      fetchIncomingClaims(user.uid),
      fetchSubmittedClaims(user.uid),
    ])
      .then(([rRes, icRes, scRes]) => {
        const errors: string[] = [];
        if (rRes.status === 'fulfilled') {
          setReports(rRes.value);
        } else {
          errors.push(
            rRes.reason instanceof Error ? rRes.reason.message : 'Could not load reports.',
          );
        }
        if (icRes.status === 'fulfilled') {
          setIncomingClaims(icRes.value);
        } else {
          errors.push(
            icRes.reason instanceof Error ? icRes.reason.message : 'Could not load incoming claims.',
          );
        }
        if (scRes.status === 'fulfilled') {
          setSubmittedClaims(scRes.value);
        } else {
          errors.push(
            scRes.reason instanceof Error ? scRes.reason.message : 'Could not load submitted claims.',
          );
        }
        if (errors.length > 0) {
          setLoadError(errors[0]);
        }
      })
      .finally(() => setLoading(false));
  }, [user]);

  const handleStatusChange = async (reportId: string, status: ReportStatus) => {
    try {
      const { report } = await updateReportStatusApi(reportId, status);
      setReports((prev) => prev.map((r) => (r.id === reportId ? report : r)));
      pushToast({
        kind: 'success',
        title: `Status updated to ${status}`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unable to update status',
      });
    }
  };

  const handleReviewClaim = async (
    claimId: string,
    decision: 'approved' | 'rejected' | 'escalated',
  ) => {
    try {
      const { claim } = await reviewClaimApi(
        claimId,
        decision,
        reviewNotes[claimId],
      );
      setIncomingClaims((prev) =>
        prev.map((c) => (c.id === claimId ? claim : c)),
      );
      if (decision === 'approved') {
        setReports((prev) =>
          prev.map((r) =>
            r.id === claim.reportId ? { ...r, status: 'recovered' } : r,
          ),
        );
      }
      pushToast({
        kind: 'success',
        title: `Claim ${decision}`,
        description: 'Audit trail updated and claimant notified.',
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Could not review claim',
        description: err instanceof Error ? err.message : 'Review failed',
      });
    }
  };

  if (!user) {
    return (
      <ServiceNotice
        kind="warning"
        title="Sign in to manage your reports & claims"
        message="Sign in to view reports you published, review incoming ownership verification claims, and mark items recovered."
      />
    );
  }

  if (loading) {
    return <LoadingState label="Loading your reports and verification reviews..." />;
  }

  return (
    <div className="space-y-10">
      {loadError && (
        <ServiceNotice
          kind="warning"
          title="Could not load Firestore reports & claims"
          message={`${loadError} Ensure Cloud Firestore is enabled and firestore.rules / firestore.indexes.json are deployed.`}
        />
      )}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Reports &amp; Claims</h1>
        <p className="text-sm text-slate-600">
          Review ownership verification answers, approve safe recoveries, or close alerts.
        </p>
      </div>

      {/* Incoming Claims Review */}
      <section aria-labelledby="incoming-claims-heading" className="space-y-4">
        <h2
          id="incoming-claims-heading"
          className="flex items-center gap-2 text-lg font-bold text-slate-900"
        >
          <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          Incoming Verification Claims ({incomingClaims.length})
        </h2>

        {incomingClaims.length === 0 ? (
          <div className="card p-5 text-sm text-slate-500">
            No incoming claims on your reports yet.
          </div>
        ) : (
          <div className="space-y-4">
            {incomingClaims.map((claim) => (
              <div key={claim.id} className="card space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/reports/${claim.reportId}`}
                      className="text-base font-bold text-slate-900 hover:text-brand-700"
                    >
                      {claim.reportTitle}
                    </Link>
                    <p className="text-xs text-slate-600">
                      Claimant: <strong>{claim.claimantName}</strong> &bull; Status:{' '}
                      <span className="font-semibold uppercase">{claim.status}</span>
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(claim.createdAt).toLocaleString()}
                  </span>
                </div>

                <p className="text-sm text-slate-700">{claim.description}</p>

                {(claim.answers?.length ?? 0) > 0 && (
                  <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-600">
                      Claimant Verification Answers
                    </p>
                    {claim.answers.map((ans) => (
                      <div key={ans.questionId} className="text-xs">
                        <p className="font-semibold text-slate-800">{ans.prompt}</p>
                        <p className="text-slate-700">Answer: {ans.answer}</p>
                      </div>
                    ))}
                  </div>
                )}

                {claim.aiConsistencyNote && (
                  <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-900">
                    <strong>AI Advisory Note (Non-Binding):</strong> {claim.aiConsistencyNote}
                  </div>
                )}

                {claim.status === 'pending' && (
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <input
                      type="text"
                      aria-label={`Review note for ${claim.claimantName}`}
                      value={reviewNotes[claim.id] || ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({
                          ...prev,
                          [claim.id]: e.target.value,
                        }))
                      }
                      placeholder="Optional recovery coordination note or rejection reason..."
                      className="input-field"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleReviewClaim(claim.id, 'approved')}
                        className="btn-primary bg-emerald-600 hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve &amp; Mark Recovered
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewClaim(claim.id, 'rejected')}
                        className="btn-danger"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Reject Claim
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewClaim(claim.id, 'escalated')}
                        className="btn-secondary"
                      >
                        <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                        Escalate to Moderator
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Published Reports */}
      <section aria-labelledby="my-reports-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="my-reports-heading" className="text-lg font-bold text-slate-900">
            My Published Reports ({reports.length})
          </h2>
          <Link to="/report" className="btn-primary text-xs">
            + Create Report
          </Link>
        </div>

        {reports.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="You have not submitted any reports"
            description="Report a lost belonging, missing/stolen vehicle, or missing pet to start automated matching and alerts."
            action={
              <Link to="/report" className="btn-primary">
                Create Report
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((report) => (
              <div key={report.id} className="space-y-2">
                <ReportCard report={report} />
                <div className="card flex items-center justify-between p-2.5 text-xs">
                  <span className="font-medium text-slate-600">Quick Status:</span>
                  <div className="flex gap-1.5">
                    {report.status !== 'recovered' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(report.id, 'recovered')}
                        className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        Mark Recovered
                      </button>
                    )}
                    {report.status !== 'closed' && (
                      <button
                        type="button"
                        onClick={() => handleStatusChange(report.id, 'closed')}
                        className="rounded bg-slate-100 px-2 py-1 font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Submitted Claims */}
      {submittedClaims.length > 0 && (
        <section aria-labelledby="submitted-claims-heading" className="space-y-3">
          <h2 id="submitted-claims-heading" className="text-lg font-bold text-slate-900">
            Claims I Submitted ({submittedClaims.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {submittedClaims.map((c) => (
              <div key={c.id} className="card p-4 text-sm">
                <div className="flex items-center justify-between">
                  <Link
                    to={`/reports/${c.reportId}`}
                    className="font-bold text-slate-900 hover:text-brand-700"
                  >
                    {c.reportTitle}
                  </Link>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase text-slate-700">
                    {c.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{c.description}</p>
                {c.reviewNotes && (
                  <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-700">
                    Reviewer note: {c.reviewNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
