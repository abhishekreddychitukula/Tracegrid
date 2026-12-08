import type { AttributeFieldConfig } from '@shared/categories.config';
import type { ReportAttributes } from '@shared/types';

interface DynamicAttributesGridProps {
  fields: AttributeFieldConfig[];
  attributes: ReportAttributes;
  onChange: (key: string, value: string) => void;
}

/**
 * Renders category-specific structured attribute fields with accessible labels.
 */
export function DynamicAttributesGrid({
  fields,
  attributes,
  onChange,
}: DynamicAttributesGridProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.key}>
          <label
            htmlFor={`attr-${field.key}`}
            className="block text-sm font-medium text-slate-700"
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
              required={field.required}
              value={attributes[field.key] || ''}
              onChange={(e) => onChange(field.key, e.target.value)}
              className="input-field mt-1"
            >
              <option value="">Select {field.label}</option>
              {field.options.map((opt: string) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`attr-${field.key}`}
              type="text"
              required={field.required}
              maxLength={80}
              value={attributes[field.key] || ''}
              onChange={(e) => onChange(field.key, e.target.value)}
              placeholder={field.placeholder}
              className="input-field mt-1"
            />
          )}
        </div>
      ))}
    </div>
  );
}
