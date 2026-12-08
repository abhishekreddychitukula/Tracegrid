import { Car, Package, PawPrint } from 'lucide-react';
import { CATEGORY_DEFINITIONS } from '@shared/categories.config';
import type { ReportCategory } from '@shared/types';

const CATEGORY_ICONS = {
  belongings: Package,
  vehicles: Car,
  pets: PawPrint,
};

interface CategorySelectorProps {
  value: ReportCategory;
  onChange: (category: ReportCategory) => void;
  compact?: boolean;
}

/**
 * Shared accessible category selector for Belongings, Vehicles, and Pets.
 */
export function CategorySelector({
  value,
  onChange,
  compact = false,
}: CategorySelectorProps) {
  return (
    <div
      className="grid gap-3 sm:grid-cols-3"
      role="group"
      aria-label="Report category"
    >
      {(Object.keys(CATEGORY_DEFINITIONS) as ReportCategory[]).map((cat) => {
        const def = CATEGORY_DEFINITIONS[cat];
        const Icon = CATEGORY_ICONS[cat];
        const selected = value === cat;
        return (
          <button
            key={cat}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(cat)}
            className={`rounded-xl border text-left transition ${
              compact ? 'p-3' : 'p-4'
            } ${
              selected
                ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-500/20'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <Icon
                className={`h-5 w-5 ${
                  selected ? 'text-brand-700' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span className="font-bold text-slate-900">{def.label}</span>
            </div>
            {compact ? (
              <p className="mt-0.5 text-xs text-slate-500">
                {def.shortLabel} matching rules
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-600">{def.description}</p>
            )}
          </button>
        );
      })}
    </div>
  );
}
