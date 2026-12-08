import {
  Briefcase,
  Car,
  PawPrint,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Sparkles,
  Image as ImageIcon,
  Pencil,
} from 'lucide-react';
import {
  CATEGORY_DEFINITIONS,
  IMAGE_REFERENCE_TYPE_LABELS,
  REPORT_STATUS_LABELS,
  REPORT_TYPE_LABELS,
} from '@shared/categories.config';
import type {
  ImageReferenceType,
  ReportCategory,
  ReportStatus,
  ReportType,
  UrgencyLevel,
} from '@shared/types';

export function CategoryBadge({ category }: { category: ReportCategory }) {
  const label = CATEGORY_DEFINITIONS[category].shortLabel;
  const styles: Record<ReportCategory, string> = {
    belongings: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    vehicles: 'bg-amber-50 text-amber-800 border-amber-200',
    pets: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  const Icon =
    category === 'belongings' ? Briefcase : category === 'vehicles' ? Car : PawPrint;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[category]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export function ReportTypeBadge({ reportType }: { reportType: ReportType }) {
  const styles: Record<ReportType, string> = {
    lost: 'bg-rose-50 text-rose-700 border-rose-200',
    found: 'bg-teal-50 text-teal-700 border-teal-200',
    missing: 'bg-orange-50 text-orange-700 border-orange-200',
    stolen: 'bg-red-100 text-red-800 border-red-300 font-semibold',
    sighted: 'bg-sky-50 text-sky-700 border-sky-200',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[reportType]}`}
    >
      {REPORT_TYPE_LABELS[reportType]}
    </span>
  );
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  const styles: Record<ReportStatus, string> = {
    active: 'bg-slate-100 text-slate-700 border-slate-200',
    matched: 'bg-brand-50 text-brand-700 border-brand-200',
    claim_pending: 'bg-amber-50 text-amber-800 border-amber-200',
    recovered: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    closed: 'bg-slate-200 text-slate-600 border-slate-300',
  };
  const Icon = status === 'recovered' ? CheckCircle2 : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {REPORT_STATUS_LABELS[status]}
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  if (urgency === 'normal') return null;
  const isCritical = urgency === 'critical';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        isCritical
          ? 'border-red-300 bg-red-600 text-white'
          : 'border-amber-300 bg-amber-100 text-amber-900'
      }`}
    >
      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      {isCritical ? 'Urgent Alert' : 'High Priority'}
    </span>
  );
}

export function ReferenceTypeBadge({
  referenceType,
}: {
  referenceType: ImageReferenceType;
}) {
  const Icon =
    referenceType === 'actual_photo'
      ? ImageIcon
      : referenceType === 'ai_generated'
        ? Sparkles
        : Pencil;

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
      <Icon className="h-3 w-3" aria-hidden="true" />
      {IMAGE_REFERENCE_TYPE_LABELS[referenceType]}
    </span>
  );
}
