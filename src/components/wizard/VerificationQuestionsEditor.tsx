import { Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { VerificationQuestionWithAnswer } from '@shared/types';

interface VerificationQuestionsEditorProps {
  questions: VerificationQuestionWithAnswer[];
  onChange: (questions: VerificationQuestionWithAnswer[]) => void;
  examples: string[];
}

/**
 * Private verification question builder stored under Firestore `privateVerification`.
 */
export function VerificationQuestionsEditor({
  questions,
  onChange,
  examples,
}: VerificationQuestionsEditorProps) {
  const addQuestion = (prompt = '') => {
    if (questions.length >= 5) return;
    onChange([
      ...questions,
      {
        id: `vq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        prompt,
        expectedAnswer: '',
      },
    ]);
  };

  const updateQuestion = (
    id: string,
    patch: Partial<VerificationQuestionWithAnswer>,
  ) => {
    onChange(questions.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  return (
    <section aria-labelledby="step5-heading" className="card space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="step5-heading" className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            5. Ownership Verification Questions (Private)
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Prompts are shown only when someone submits a claim. Expected answers are stored in
            server-protected <code>privateVerification</code> and never exposed publicly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => addQuestion('')}
          disabled={questions.length >= 5}
          className="btn-secondary text-xs"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Question
        </button>
      </div>

      {questions.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600">
          <p className="font-semibold text-slate-800">Quick-add examples:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => addQuestion(ex)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-left text-[11px] hover:border-brand-400"
              >
                + {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {questions.map((vq, idx) => (
        <div
          key={vq.id}
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">
              Question {idx + 1}
            </span>
            <button
              type="button"
              onClick={() => onChange(questions.filter((q) => q.id !== vq.id))}
              aria-label={`Remove verification question ${idx + 1}`}
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div>
            <label
              htmlFor={`vq-prompt-${vq.id}`}
              className="block text-xs font-medium text-slate-700"
            >
              Question shown to claimant
            </label>
            <input
              id={`vq-prompt-${vq.id}`}
              type="text"
              required
              value={vq.prompt}
              onChange={(e) => updateQuestion(vq.id, { prompt: e.target.value })}
              placeholder="Question shown to claimant (e.g., What item is in the hidden inner pocket?)"
              className="input-field mt-1"
            />
          </div>
          <div>
            <label
              htmlFor={`vq-answer-${vq.id}`}
              className="block text-xs font-medium text-slate-700"
            >
              Private expected answer
            </label>
            <input
              id={`vq-answer-${vq.id}`}
              type="text"
              required
              value={vq.expectedAnswer}
              onChange={(e) =>
                updateQuestion(vq.id, { expectedAnswer: e.target.value })
              }
              placeholder="Private expected answer (never exposed publicly)"
              className="input-field mt-1"
            />
          </div>
        </div>
      ))}
    </section>
  );
}
