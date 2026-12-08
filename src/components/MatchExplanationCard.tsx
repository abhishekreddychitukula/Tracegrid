import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
} from 'lucide-react';
import type { MatchResult } from '@shared/types';
import { CategoryBadge, ReportTypeBadge } from './Badges';

export function MatchExplanationCard({ match }: { match: MatchResult }) {
  const bandColors = {
    high: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    medium: 'border-amber-300 bg-amber-50 text-amber-800',
    low: 'border-slate-300 bg-slate-100 text-slate-700',
  };

  return (
    <div className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase ${bandColors[match.confidenceBand]}`}
            >
              {match.confidenceBand} match ({match.score}/100)
            </span>
            {match.targetReport && (
              <>
                <CategoryBadge category={match.targetReport.category} />
                <ReportTypeBadge reportType={match.targetReport.reportType} />
              </>
            )}
          </div>
          <h3 className="mt-2 text-base font-semibold text-slate-900">
            {match.targetReport?.title || `Report ${match.targetReportId}`}
          </h3>
        </div>

        <Link
          to={`/reports/${match.targetReportId}`}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          Open report
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <p className="mt-2 text-sm text-slate-700">{match.explanation}</p>

      {match.evidenceSignals.length > 0 && (
        <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
          {match.evidenceSignals.map((sig, idx) => {
            const Icon =
              sig.kind === 'contradiction'
                ? AlertCircle
                : sig.kind === 'proximity'
                  ? MapPin
                  : sig.kind === 'temporal'
                    ? Clock
                    : sig.kind === 'limitation'
                      ? Info
                      : CheckCircle2;
            const tone =
              sig.kind === 'contradiction'
                ? 'text-rose-700'
                : sig.kind === 'limitation'
                  ? 'text-slate-500'
                  : 'text-emerald-700';

            return (
              <li
                key={`${sig.field}-${idx}`}
                className="flex items-start gap-2 text-xs text-slate-700"
              >
                <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${tone}`} aria-hidden="true" />
                <span className="flex-1">{sig.detail}</span>
                {sig.weight !== 0 && (
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      sig.weight > 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {sig.weight > 0 ? `+${sig.weight}` : sig.weight}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
        {match.limitationNote}
      </p>
    </div>
  );
}
