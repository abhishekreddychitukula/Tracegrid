import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { containsPrivateIdentifier, sanitizeTags } from '@shared/tagSanitizer';

interface TagEditorProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  onPrivateBlocked?: () => void;
}

/**
 * Interactive tag editor that blocks private identifiers and cleans public search tags.
 */
export function TagEditor({ tags, onChange, onPrivateBlocked }: TagEditorProps) {
  const [tagInput, setTagInput] = useState('');

  const addTag = () => {
    const raw = tagInput.trim();
    if (!raw) return;
    if (containsPrivateIdentifier(raw)) {
      onPrivateBlocked?.();
      return;
    }
    const { tags: clean } = sanitizeTags([...tags, raw]);
    onChange(clean);
    setTagInput('');
  };

  return (
    <div>
      <label htmlFor="tag-input" className="block text-sm font-medium text-slate-700">
        Public Search Tags (Editable — Private IDs Automatically Blocked)
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="tag-input"
          type="text"
          value={tagInput}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder="Add a tag and press Enter (e.g., yellow-zipper)"
          className="input-field flex-1"
        />
        <button type="button" onClick={addTag} className="btn-secondary">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </div>
      {tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800"
            >
              #{tag}
              <button
                type="button"
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                aria-label={`Remove tag ${tag}`}
                className="rounded-full p-0.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
