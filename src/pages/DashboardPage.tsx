import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FilePlus2,
  GitCompare,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  fetchActiveCommunityAlerts,
  fetchIncomingClaims,
  fetchRecentSightings,
  fetchReportsPage,
} from '@/services/firestore.service';
import type { Claim, CommunityAlert, Report, Sighting } from '@shared/types';
import { CategoryBadge, ReportTypeBadge } from '@/components/Badges';
import { ReportCard } from '@/components/ReportCard';
import { EmptyState, LoadingState } from '@/components/States';

export function DashboardPage() {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [alerts, setAlerts] = useState<CommunityAlert[]>([]);
  const [sightings, setSightings] = useState<Sighting[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [reportsRes, alertsRes, sightingsRes, claimsRes] =
          await Promise.allSettled([
            fetchReportsPage({ pageSize: 18 }),
            fetchActiveCommunityAlerts(),
            fetchRecentSightings(6),
            user ? fetchIncomingClaims(user.uid) : Promise.resolve([]),
          ]);
        if (!active) return;
        if (reportsRes.status === 'fulfilled') {
          setReports(reportsRes.value.reports);
        }
        if (alertsRes.status === 'fulfilled') {
          setAlerts(alertsRes.value);
        }
        if (sightingsRes.status === 'fulfilled') {
          setSightings(sightingsRes.value);
        }
        if (claimsRes.status === 'fulfilled') {
          setClaims(claimsRes.value);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const activeCount = reports.filter((r) => r.status === 'active').length;
  const matchedCount = reports.filter((r) => r.status === 'matched').length;
  const recoveredReports = reports.filter((r) => r.status === 'recovered');
  const pendingClaims = claims.filter((c) => c.status === 'pending');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recovery Operations Dashboard</h1>
          <p className="text-sm text-slate-600">
            Unified view of active reports, potential matches, urgent community alerts, sightings,
            and recovery progress across belongings, vehicles, and pets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/ai-search" className="btn-secondary">
            <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Find with AI
          </Link>
          <Link to="/report" className="btn-primary">
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            New Report
          </Link>
        </div>
      </div>

      <section aria-label="Summary metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Active Reports</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{activeCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Potential Matches</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-brand-700">
            <GitCompare className="h-5 w-5" aria-hidden="true" />
            {matchedCount}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Recent Sightings</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-sky-700">
            <Eye className="h-5 w-5" aria-hidden="true" />
            {sightings.length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Urgent Alerts</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-rose-700">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            {alerts.length}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Pending Claims</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{pendingClaims.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-slate-500">Recovered</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-emerald-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            {recoveredReports.length}
          </p>
        </div>
      </section>

      {loading ? (
        <LoadingState label="Loading unified recovery dashboard..." />
      ) : (
        <>
          {alerts.length > 0 && (
            <section aria-labelledby="urgent-alerts-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2
                  id="urgent-alerts-heading"
                  className="flex items-center gap-2 text-lg font-bold text-slate-900"
                >
                  <ShieldAlert className="h-5 w-5 text-rose-600" aria-hidden="true" />
                  Urgent Community Sighting Alerts (Vehicles &amp; Pets)
                </h2>
                <Link to="/notifications" className="text-xs font-semibold text-brand-600 hover:underline">
                  Manage alert preferences &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {alerts.slice(0, 4).map((alert) => (
                  <div
                    key={alert.id}
                    className="card flex items-start gap-4 border-l-4 border-l-rose-600 p-4"
                  >
                    {alert.referenceImageUrl && (
                      <img
                        src={alert.referenceImageUrl}
                        alt={alert.title}
                        className="h-20 w-24 shrink-0 rounded-lg object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CategoryBadge category={alert.category} />
                        <ReportTypeBadge reportType={alert.reportType} />
                        <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-rose-800">
                          {alert.urgency}
                        </span>
                      </div>
                      <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900">
                        {alert.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                        {alert.safeSummary}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="text-slate-500">{alert.location.approximateLabel}</span>
                        <Link
                          to={`/reports/${alert.reportId}?action=sighting`}
                          className="font-semibold text-brand-600 hover:underline"
                        >
                          Submit a sighting &rarr;
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section aria-labelledby="recent-reports-heading" className="space-y-3 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 id="recent-reports-heading" className="text-lg font-bold text-slate-900">
                  Latest Active &amp; Matched Reports
                </h2>
                <Link to="/explore" className="text-xs font-semibold text-brand-600 hover:underline">
                  View all in Explore &rarr;
                </Link>
              </div>
              {reports.length === 0 ? (
                <EmptyState
                  icon={FilePlus2}
                  title="No reports published yet"
                  description="Be the first to report a lost belonging, missing/stolen vehicle, or missing pet using our AI-assisted wizard."
                  action={
                    <Link to="/report" className="btn-primary">
                      Create First Report
                    </Link>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {reports.slice(0, 6).map((report) => (
                    <ReportCard key={report.id} report={report} />
                  ))}
                </div>
              )}
            </section>

            <aside className="space-y-6">
              <section aria-labelledby="recent-sightings-heading" className="card p-4">
                <h2 id="recent-sightings-heading" className="text-base font-bold text-slate-900">
                  Recent Community Sightings
                </h2>
                {sightings.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No sightings logged yet. Community sightings appear here with match evaluations.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {sightings.map((s) => (
                      <li key={s.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <Link
                          to={`/reports/${s.reportId}`}
                          className="block text-xs font-semibold text-slate-900 hover:text-brand-700"
                        >
                          {s.description.slice(0, 80)}
                        </Link>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{s.location.approximateLabel}</span>
                          {s.matchScore !== undefined && (
                            <span className="font-semibold text-brand-700">
                              Match {s.matchScore}/100
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="pending-claims-heading" className="card p-4">
                <div className="flex items-center justify-between">
                  <h2 id="pending-claims-heading" className="text-base font-bold text-slate-900">
                    Pending Claims &amp; Recoveries
                  </h2>
                  <Link to="/my-reports" className="text-xs font-semibold text-brand-600 hover:underline">
                    Review
                  </Link>
                </div>
                {pendingClaims.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    {user
                      ? 'No pending ownership claims awaiting your review.'
                      : 'Sign in to review incoming ownership claims on your reports.'}
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {pendingClaims.map((c) => (
                      <li key={c.id} className="rounded-lg bg-amber-50 p-2.5 text-xs">
                        <p className="font-semibold text-slate-900">{c.reportTitle}</p>
                        <p className="text-slate-600">From {c.claimantName}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
