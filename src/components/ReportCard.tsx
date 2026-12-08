import { Link } from 'react-router-dom';
import { Calendar, Eye, GitCompare, MapPin, ShieldCheck } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '@shared/categories.config';
import type { Report } from '@shared/types';
import {
  CategoryBadge,
  ReferenceTypeBadge,
  ReportTypeBadge,
  StatusBadge,
  UrgencyBadge,
} from './Badges';

export function ReportCard({ report }: { report: Report }) {
  const firstImage = report.images?.[0];
  const categoryDef = CATEGORY_DEFINITIONS[report.category];
  const highlightAttrs = categoryDef.attributeFields
    .map((f) => ({ label: f.label, val: report.attributes?.[f.key] }))
    .filter((item) => Boolean(item.val))
    .slice(0, 3);

  const formattedDate = new Date(report.incidentAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:border-brand-300 hover:shadow-md">
      <Link to={`/reports/${report.id}`} className="block focus:outline-none">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
          {firstImage ? (
            <>
              <img
                src={firstImage.url}
                alt={`${report.title} (${firstImage.referenceType.replace('_', ' ')})`}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              />
              <div className="absolute left-2.5 top-2.5">
                <ReferenceTypeBadge referenceType={firstImage.referenceType} />
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
              <span className="text-xs font-medium">No reference image supplied</span>
            </div>
          )}
          {report.urgency !== 'normal' && (
            <div className="absolute right-2.5 top-2.5">
              <UrgencyBadge urgency={report.urgency} />
            </div>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={report.category} />
          <ReportTypeBadge reportType={report.reportType} />
          <StatusBadge status={report.status} />
        </div>

        <Link
          to={`/reports/${report.id}`}
          className="mt-2.5 block text-base font-semibold text-slate-900 hover:text-brand-700"
        >
          {report.title}
        </Link>

        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{report.description}</p>

        {highlightAttrs.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg bg-slate-50 p-2.5 text-xs">
            {highlightAttrs.map((item) => (
              <div key={item.label} className="truncate">
                <dt className="inline text-slate-500">{item.label}: </dt>
                <dd className="inline font-medium text-slate-800">{item.val}</dd>
              </div>
            ))}
          </dl>
        )}

        {report.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {report.tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              {report.location.approximateLabel}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {formattedDate}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {report.sightingsCount} sightings
            </span>
            <span className="inline-flex items-center gap-1">
              <GitCompare className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {report.matchesCount} matches
            </span>
            {report.hasVerificationQuestions && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verified Q&amp;A
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
