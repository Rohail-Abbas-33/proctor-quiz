import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { createQuiz, updateQuiz } from '../services/quizService';
import type { Quiz, QuizQuestion } from '../types';
import { SUGGESTED_CATEGORIES } from '../utils/categories';
import {
  downloadSampleQuizCsv,
  parseMcqCsv,
  type ParsedCsvResult,
} from '../utils/csvQuizParser';

interface QuizBuilderProps {
  adminUid: string;
  editingQuiz: Quiz | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}

interface DraftQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

function makeEmptyQuestion(idx: number): DraftQuestion {
  return {
    id: `q${idx}_${Date.now().toString(36).slice(-3)}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
  };
}

function toDraftQuestions(questions: QuizQuestion[]): DraftQuestion[] {
  return questions.map((q) => {
    const padded = [...q.options];
    while (padded.length < 4) padded.push('');
    return {
      id: q.id,
      prompt: q.prompt,
      options: padded.slice(0, 4),
      correctIndex: Math.min(q.correctIndex, Math.max(0, padded.length - 1)),
    };
  });
}

export function QuizBuilder({
  adminUid,
  editingQuiz,
  onCancel,
  onSaved,
  onError,
}: QuizBuilderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(editingQuiz?.title ?? '');
  const [subject, setSubject] = useState(editingQuiz?.subject ?? '');
  const [description, setDescription] = useState(editingQuiz?.description ?? '');
  const [durationMinutes, setDurationMinutes] = useState(
    editingQuiz ? Math.max(1, Math.round(editingQuiz.durationSeconds / 60)) : 30,
  );
  const [isPublished, setIsPublished] = useState(editingQuiz?.isPublished ?? true);
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>(() =>
    editingQuiz ? toDraftQuestions(editingQuiz.questions) : [makeEmptyQuestion(1)],
  );

  // Bulk CSV upload preview state
  const [csvPreview, setCsvPreview] = useState<ParsedCsvResult | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [showAllManual, setShowAllManual] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseMcqCsv(text);
      setCsvFileName(file.name);
      setCsvPreview(parsed);
    } catch {
      onError('Could not read the selected CSV file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemovePreviewQuestion = (index: number) => {
    setCsvPreview((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        questions: prev.questions.filter((_, i) => i !== index),
      };
    });
  };

  const handleApplyCsvPreview = () => {
    if (!csvPreview || csvPreview.questions.length === 0) return;
    const importedDrafts = toDraftQuestions(csvPreview.questions);

    setDraftQuestions((prev) => {
      if (importMode === 'replace') {
        return importedDrafts.slice(0, 200);
      }
      const existingNonEmpty = prev.filter(
        (q) => q.prompt.trim().length > 0 || q.options.some((o) => o.trim().length > 0),
      );
      return [...existingNonEmpty, ...importedDrafts].slice(0, 200);
    });

    setCsvPreview(null);
    setCsvFileName(null);
    setShowAllManual(false);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      onError('Please enter a quiz title (at least 3 characters).');
      return;
    }
    if (subject.trim().length < 2) {
      onError('Please enter a category (at least 2 characters).');
      return;
    }

    const activeSource =
      csvPreview && csvPreview.questions.length > 0
        ? toDraftQuestions(csvPreview.questions)
        : draftQuestions;

    const cleanedQuestions: QuizQuestion[] = [];
    for (let i = 0; i < activeSource.length; i += 1) {
      const dq = activeSource[i];
      const prompt = dq.prompt.trim();
      const options = dq.options.map((o) => o.trim()).filter(Boolean);
      if (prompt.length < 3 || options.length < 2) {
        onError(
          `Question ${i + 1} needs a prompt and at least 2 answer options.`,
        );
        return;
      }
      cleanedQuestions.push({
        id: `q${i + 1}`,
        prompt,
        options,
        correctIndex: Math.min(dq.correctIndex, options.length - 1),
      });
    }

    if (cleanedQuestions.length === 0) {
      onError('Add at least 1 question manually or via CSV upload.');
      return;
    }

    setIsSaving(true);
    const payload = {
      title: title.trim(),
      subject: subject.trim(),
      description: description.trim() || 'Timed multiple-choice assessment.',
      durationSeconds: Math.max(30, Math.min(7200, Math.round(durationMinutes * 60))),
      questions: cleanedQuestions.slice(0, 200),
      isPublished,
    };

    try {
      if (editingQuiz) {
        await updateQuiz(editingQuiz.id, payload);
        onSaved(`Updated "${payload.title}" (${payload.questions.length} MCQs).`);
      } else {
        await createQuiz(adminUid, payload);
        onSaved(`Created "${payload.title}" (${payload.questions.length} MCQs).`);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save assessment.');
    } finally {
      setIsSaving(false);
    }
  };

  const manualVisibleLimit = showAllManual ? draftQuestions.length : 15;
  const displayedManual = draftQuestions.slice(0, manualVisibleLimit);
  const hiddenManualCount = draftQuestions.length - displayedManual.length;

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {editingQuiz ? `Edit Quiz: ${editingQuiz.title}` : 'Create New Quiz Pack'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add MCQs manually or upload up to 200 questions at once using a CSV file.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          Cancel
        </button>
      </div>

      {/* Metadata fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Quiz Title
          </label>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. MID B6 WEB"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Time Limit (minutes)
          </label>
          <input
            type="number"
            min={1}
            max={120}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value) || 1)}
            className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Category
          </label>
          <input
            type="text"
            required
            maxLength={60}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Technology, Science, or custom name"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {SUGGESTED_CATEGORIES.slice(0, 4).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSubject(preset)}
                className={`px-2 py-0.5 text-[11px] rounded border transition-colors cursor-pointer ${
                  subject === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Short Description
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short summary shown on the Quiz Pack card."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* Bulk CSV Upload Section */}
      <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/70 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Bulk MCQ Upload (CSV / Excel)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Columns:{' '}
                <span className="font-mono text-[11px] text-slate-800">
                  question,optionA,optionB,optionC,optionD,correctAnswer
                </span>{' '}
                (A/B/C/D or 1-4)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadSampleQuizCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Sample CSV Template
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleFileSelected(e)}
              className="sr-only"
              id="bulk-mcq-csv-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload CSV
            </button>
          </div>
        </div>

        {/* Parsed CSV Preview */}
        {csvPreview && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Preview: {csvFileName}
                </p>
                <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                  {csvPreview.questions.length} valid MCQ
                  {csvPreview.questions.length === 1 ? '' : 's'} parsed
                  {csvPreview.errors.length > 0
                    ? ` · ${csvPreview.errors.length} row error${csvPreview.errors.length === 1 ? '' : 's'}`
                    : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      importMode === 'replace'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Replace list
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('append')}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                      importMode === 'append'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Append
                  </button>
                </div>

                <button
                  type="button"
                  disabled={csvPreview.questions.length === 0}
                  onClick={handleApplyCsvPreview}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Apply to Editor
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCsvPreview(null);
                    setCsvFileName(null);
                  }}
                  className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>

            {csvPreview.errors.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1 max-h-28 overflow-y-auto">
                <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Skipped rows
                </p>
                {csvPreview.errors.slice(0, 15).map((err, i) => (
                  <p key={i} className="text-xs text-amber-800 font-mono">
                    {err}
                  </p>
                ))}
                {csvPreview.errors.length > 15 && (
                  <p className="text-xs text-amber-800">
                    +{csvPreview.errors.length - 15} more warnings
                  </p>
                )}
              </div>
            )}

            {csvPreview.questions.length > 0 && (
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {csvPreview.questions.map((q, idx) => (
                  <div key={q.id} className="p-3.5 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-semibold text-slate-900 leading-snug">
                        <span className="font-mono text-slate-500 mr-1.5">
                          Q{idx + 1}.
                        </span>
                        {q.prompt}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleRemovePreviewQuestion(idx)}
                        aria-label={`Remove parsed question ${idx + 1}`}
                        className="text-slate-400 hover:text-red-700 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = optIdx === q.correctIndex;
                        return (
                          <div
                            key={`${q.id}_${optIdx}`}
                            className={`px-2.5 py-1.5 rounded border flex items-center gap-1.5 ${
                              isCorrect
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {isCorrect && (
                              <CheckCircle2
                                className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span className="font-mono text-[11px] shrink-0">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <span className="truncate">{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              Tip: You can click &ldquo;Apply to Editor&rdquo; to mix with manual questions, or click &ldquo;Save Quiz Pack&rdquo; directly to save the previewed CSV questions right away.
            </p>
          </div>
        )}
      </div>

      {/* Manual MCQ Builder */}
      <div className="border-t border-slate-200 pt-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 tabular-nums">
            Questions in Quiz ({draftQuestions.length})
          </h3>
          <button
            type="button"
            disabled={draftQuestions.length >= 200}
            onClick={() => {
              setDraftQuestions((prev) => [
                ...prev,
                makeEmptyQuestion(prev.length + 1),
              ]);
              setShowAllManual(true);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add manual question
          </button>
        </div>

        <div className="space-y-3">
          {displayedManual.map((dq, qIdx) => (
            <div
              key={dq.id}
              className="border border-slate-200 rounded-lg p-4 space-y-3 bg-slate-50/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-medium text-slate-600 tabular-nums">
                  Question {qIdx + 1}
                </span>
                {draftQuestions.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftQuestions((prev) =>
                        prev.filter((_, i) => i !== qIdx),
                      )
                    }
                    className="text-xs text-red-700 hover:text-red-900 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                type="text"
                maxLength={500}
                value={dq.prompt}
                onChange={(e) =>
                  setDraftQuestions((prev) =>
                    prev.map((item, i) =>
                      i === qIdx ? { ...item, prompt: e.target.value } : item,
                    ),
                  )
                }
                placeholder="Enter question prompt..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {dq.options.map((opt, optIdx) => (
                  <div key={`${dq.id}_${optIdx}`} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct_${dq.id}`}
                      checked={dq.correctIndex === optIdx}
                      onChange={() =>
                        setDraftQuestions((prev) =>
                          prev.map((item, i) =>
                            i === qIdx ? { ...item, correctIndex: optIdx } : item,
                          ),
                        )
                      }
                      aria-label={`Mark option ${String.fromCharCode(65 + optIdx)} as correct`}
                      className="h-4 w-4 text-slate-900 focus:ring-slate-900"
                    />
                    <input
                      type="text"
                      maxLength={240}
                      value={opt}
                      onChange={(e) =>
                        setDraftQuestions((prev) =>
                          prev.map((item, i) => {
                            if (i !== qIdx) return item;
                            const nextOpts = [...item.options];
                            nextOpts[optIdx] = e.target.value;
                            return { ...item, options: nextOpts };
                          }),
                        )
                      }
                      placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                      className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {hiddenManualCount > 0 && (
          <button
            type="button"
            onClick={() => setShowAllManual(true)}
            className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            Show {hiddenManualCount} more question{hiddenManualCount === 1 ? '' : 's'}
          </button>
        )}
      </div>

      {/* Save footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          Publish immediately for students
        </label>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isSaving
              ? 'Saving...'
              : editingQuiz
                ? 'Save Changes'
                : 'Save Quiz Pack'}
          </button>
        </div>
      </div>
    </form>
  );
}
