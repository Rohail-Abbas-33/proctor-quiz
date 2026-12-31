import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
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
import { toTitleCase } from '../utils/format';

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

  // Bulk CSV upload modal preview state
  const [csvPreview, setCsvPreview] = useState<ParsedCsvResult | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [lastImportedNote, setLastImportedNote] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [showAllManual, setShowAllManual] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!csvPreview) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCsvPreview(null);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [csvPreview]);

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
    const appliedCount = importedDrafts.length;
    const sourceFile = csvFileName || 'CSV file';

    setDraftQuestions((prev) => {
      if (importMode === 'replace') {
        return importedDrafts.slice(0, 200);
      }
      const existingNonEmpty = prev.filter(
        (q) => q.prompt.trim().length > 0 || q.options.some((o) => o.trim().length > 0),
      );
      return [...existingNonEmpty, ...importedDrafts].slice(0, 200);
    });

    setLastImportedNote(
      `${importMode === 'replace' ? 'Loaded' : 'Appended'} ${appliedCount} MCQ${
        appliedCount === 1 ? '' : 's'
      } from ${sourceFile}.`,
    );
    setCsvPreview(null);
    setCsvFileName(null);
    setShowAllManual(false);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      onError('Please enter an assessment title (at least 3 characters).');
      return;
    }
    if (subject.trim().length < 2) {
      onError('Please enter a category (at least 2 characters).');
      return;
    }

    const cleanedQuestions: QuizQuestion[] = [];
    for (let i = 0; i < draftQuestions.length; i += 1) {
      const dq = draftQuestions[i];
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
    <>
      <form
        onSubmit={(e) => void handleSave(e)}
        className="royal-glass-warm rounded-2xl p-6 sm:p-8 space-y-6 animate-fade-rise"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
          <div>
            <h2 className="font-['Times_New_Roman',Times,serif] text-[24px] font-bold tracking-tight text-slate-950">
              {editingQuiz ? `Edit Assessment: ${editingQuiz.title}` : 'Create New Assessment'}
            </h2>
            <p className="font-['Lora',Georgia,serif] text-[14.5px] font-normal text-slate-700 mt-1">
              Add questions manually or import up to 200 MCQs at once using a CSV file.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[13.5px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Cancel
          </button>
        </div>

        {/* Metadata fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="sm:col-span-2">
            <label className="block text-[13.5px] font-semibold text-slate-800 mb-1.5">
              Assessment Title
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Midterm Web Development Exam"
              className="w-full px-4 py-3 text-[15px] font-medium rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
            />
          </div>
          <div>
            <label className="block text-[13.5px] font-semibold text-slate-800 mb-1.5">
              Time Limit (minutes)
            </label>
            <input
              type="number"
              min={1}
              max={120}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 1)}
              className="w-full px-4 py-3 text-[15px] font-numeric font-semibold rounded-xl bg-white/95 border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-[13.5px] font-semibold text-slate-800 mb-1.5">
              Category
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Technology, Science, or custom name"
              className="w-full px-4 py-3 text-[15px] font-medium rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
            />
            <div className="flex flex-wrap gap-2 mt-2.5">
              {SUGGESTED_CATEGORIES.slice(0, 4).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSubject(preset)}
                  className={`px-3 py-1 text-[12.5px] font-bold rounded-lg border transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
                    subject === preset
                      ? 'bg-[#172554] text-[#F5DEB3] border-[#D4AF37]/70'
                      : 'bg-[#EEF2FF] text-[#3730A3] border-[#C7D2FE] hover:bg-[#1D4ED8] hover:text-white hover:border-[#1D4ED8]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[13.5px] font-semibold text-slate-800 mb-1.5">
              Short Description
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief overview shown on the Assessment Library card."
              className="w-full px-4 py-3 text-[15px] font-medium rounded-xl bg-white/95 border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
            />
          </div>
        </div>

        {/* Bulk CSV Upload Section */}
        <div className="border border-[#BFDBFE] rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[#F4F7FF] via-white to-[#FDF8EE] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10.5 h-10.5 rounded-xl bg-gradient-to-br from-[#0B1120] to-[#172554] border border-[#D4AF37]/35 flex items-center justify-center text-[#F5DEB3] shrink-0">
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="font-['Times_New_Roman',Times,serif] text-[18px] font-bold text-slate-950">
                  Bulk MCQ Import (CSV / Excel — up to 200 questions)
                </h3>
                <p className="font-['Lora',Georgia,serif] text-[13.5px] font-normal text-slate-700 mt-0.5">
                  Columns: question, optionA, optionB, optionC, optionD, correctAnswer (A/B/C/D or 1–4)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={downloadSampleQuizCsv}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-slate-50 hover:border-[#D4AF37]/70 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-[#172554]" aria-hidden="true" />
                Sample CSV Template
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
                className="royal-btn-gold inline-flex items-center gap-2 px-5 py-2.5 text-[13.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Upload CSV
              </button>
            </div>
          </div>

          {lastImportedNote && (
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[13.5px] font-semibold text-[#059669]">
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
              {lastImportedNote}
            </div>
          )}
        </div>

        {/* Manual MCQ Builder */}
        <div className="border-t border-slate-200/80 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-['Times_New_Roman',Times,serif] text-[20px] font-bold text-slate-950 tabular-nums">
              Questions ({draftQuestions.length})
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13.5px] font-semibold text-[#172554] hover:bg-[#F5F7FB] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer disabled:opacity-40"
            >
              <Plus className="w-4 h-4 text-[#9A791C]" aria-hidden="true" />
              Add Question
            </button>
          </div>

          <div className="space-y-4">
            {displayedManual.map((dq, qIdx) => (
              <div
                key={dq.id}
                className="border border-slate-300 rounded-xl p-5 space-y-3.5 bg-white/85"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#EEF2FF] border border-[#C7D2FE] text-[12.5px] font-numeric font-bold text-[#3730A3]">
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
                      className="px-2.5 py-1 rounded-lg text-[13px] font-semibold text-red-700 hover:bg-red-50 active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer"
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
                  className="w-full px-4 py-2.5 text-[15px] font-semibold rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {dq.options.map((opt, optIdx) => (
                    <div key={`${dq.id}_${optIdx}`} className="flex items-center gap-2.5">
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
                        className="h-4.5 w-4.5 accent-[#172554] focus:ring-[#D4AF37]"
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
                        className="flex-1 px-3.5 py-2 text-[14.5px] font-medium rounded-xl bg-white border border-slate-300 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/40 focus:border-[#D4AF37] transition-all"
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
              className="w-full py-2.5 text-[14px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer"
            >
              Show {hiddenManualCount} more question{hiddenManualCount === 1 ? '' : 's'}
            </button>
          )}
        </div>

        {/* Save footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-5">
          <label className="inline-flex items-center gap-2.5 text-[14.5px] font-medium text-[#172033] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4.5 w-4.5 rounded border-slate-300 accent-[#172554] focus:ring-[#D4AF37]"
            />
            Publish immediately in the Assessment Library
          </label>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 text-[14.5px] font-semibold text-[#172033] bg-white border border-slate-300 rounded-xl hover:bg-[#F5F7FB] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="royal-btn-gold px-6.5 py-2.5 text-[14.5px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSaving
                ? 'Saving...'
                : editingQuiz
                  ? 'Save Changes'
                  : 'Save Assessment'}
            </button>
          </div>
        </div>
      </form>

      {/* Dedicated CSV Preview Modal Popup */}
      {csvPreview && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1120]/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-preview-modal-title"
          onClick={() => setCsvPreview(null)}
        >
          <div
            className="bg-gradient-to-br from-[#F8FAFC] via-[#F4F7FF] to-[#FDF8EE] border border-[#CBD5E1] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl shadow-[#0B1120]/30 animate-modal-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#0B1120] via-[#0F1A36] to-[#172554] px-6 sm:px-8 py-5 border-b-2 border-[#D4AF37]/50 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13px] font-medium tracking-[0.06em] text-[#F5DEB3] mb-0.5">
                  CSV Import Preview
                </p>
                <h2
                  id="csv-preview-modal-title"
                  className="font-['Times_New_Roman',Times,serif] text-2xl sm:text-[28px] font-bold text-white truncate"
                >
                  {csvFileName || 'Uploaded CSV'}
                </h2>
                <p className="text-[13.5px] font-normal text-slate-300 mt-1 tabular-nums">
                  {csvPreview.questions.length} valid MCQ
                  {csvPreview.questions.length === 1 ? '' : 's'} parsed
                  {csvPreview.errors.length > 0
                    ? ` · ${csvPreview.errors.length} skipped row${
                        csvPreview.errors.length === 1 ? '' : 's'
                      }`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCsvPreview(null)}
                aria-label="Close CSV preview modal"
                className="p-2 text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto px-5 sm:px-8 py-5 space-y-4 flex-1">
              {csvPreview.errors.length > 0 && (
                <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-4 space-y-1 max-h-36 overflow-y-auto">
                  <p className="text-[13.5px] font-semibold text-[#92400E] flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                    Skipped rows ({csvPreview.errors.length})
                  </p>
                  {csvPreview.errors.slice(0, 20).map((err, i) => (
                    <p key={i} className="text-[13px] text-[#92400E]/90 font-normal">
                      {err}
                    </p>
                  ))}
                  {csvPreview.errors.length > 20 && (
                    <p className="text-[13px] font-medium text-[#B45309]">
                      +{csvPreview.errors.length - 20} more warnings
                    </p>
                  )}
                </div>
              )}

              {csvPreview.questions.length === 0 ? (
                <div className="royal-glass rounded-2xl px-6 py-12 text-center">
                  <p className="text-[15.5px] font-bold text-slate-950 mb-1.5">
                    No valid questions found in this CSV
                  </p>
                  <p className="text-[14px] font-medium text-slate-700">
                    Download the sample template and ensure columns match question, optionA, optionB, optionC, optionD, correctAnswer.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {csvPreview.questions.map((q, idx) => (
                    <div
                      key={`${q.id}_${idx}`}
                      className="royal-glass rounded-xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-['Lora',Georgia,serif] text-[16px] font-semibold text-slate-950 leading-snug">
                          <span className="font-['Poppins',sans-serif] font-extrabold text-[#1D4ED8] mr-2">
                            Q{idx + 1}.
                          </span>
                          {toTitleCase(q.prompt)}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleRemovePreviewQuestion(idx)}
                          aria-label={`Remove parsed question ${idx + 1}`}
                          className="p-1.5 text-slate-600 hover:text-[#E11D48] hover:bg-[#FFF1F2] active:scale-95 rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {q.options.map((opt, optIdx) => {
                          const isCorrect = optIdx === q.correctIndex;
                          return (
                            <div
                              key={`${q.id}_${optIdx}`}
                              className={`px-3.5 py-2.5 rounded-xl border text-[14px] font-semibold flex items-center gap-2 ${
                                isCorrect
                                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                                  : 'bg-white/90 border-slate-300 text-slate-800'
                              }`}
                            >
                              {isCorrect && (
                                <CheckCircle2
                                  className="w-4 h-4 text-[#059669] shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="font-semibold shrink-0">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span className="leading-snug break-words">
                                {toTitleCase(opt)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50/95 border-t border-slate-300 px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#EEF2FF] rounded-xl border border-[#DBEAFE] text-[13.5px]">
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`px-3.5 py-1.5 rounded-lg font-bold transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
                    importMode === 'replace'
                      ? 'bg-[#172554] text-[#F5DEB3] shadow-sm'
                      : 'text-slate-700 hover:bg-white hover:text-slate-950'
                  }`}
                >
                  Replace List
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('append')}
                  className={`px-3.5 py-1.5 rounded-lg font-bold transition-all duration-200 ease-out active:scale-[0.98] cursor-pointer ${
                    importMode === 'append'
                      ? 'bg-[#172554] text-[#F5DEB3] shadow-sm'
                      : 'text-slate-700 hover:bg-white hover:text-slate-950'
                  }`}
                >
                  Append to List
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCsvPreview(null)}
                  className="px-4.5 py-2.5 text-[14px] font-semibold text-[#172033] bg-white border border-[#CBD5E1] rounded-xl hover:bg-[#F4F7FF] hover:border-[#93C5FD] active:scale-[0.98] transition-all duration-200 ease-out cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={csvPreview.questions.length === 0}
                  onClick={handleApplyCsvPreview}
                  className="royal-btn-gold px-5.5 py-2.5 text-[14px] font-semibold rounded-xl transition-all duration-200 ease-out cursor-pointer disabled:opacity-40 whitespace-nowrap"
                >
                  Apply to Editor ({csvPreview.questions.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
