import type { QuizQuestion } from '../types';

export interface ParsedCsvResult {
  questions: QuizQuestion[];
  errors: string[];
  totalDataRows: number;
}

/**
 * RFC-4180 compliant CSV parser that supports quoted fields, escaped quotes (""),
 * embedded commas/newlines, and UTF-8 BOM from Excel / Google Sheets exports.
 */
function parseCsvRows(input: string): string[][] {
  const clean = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function parseCorrectAnswerIndex(raw: string, optionCount: number): number | null {
  const normalized = raw.trim().toUpperCase().replace(/^OPTION\s+/, '');
  if (normalized === 'A' || normalized === '1') return 0 < optionCount ? 0 : null;
  if (normalized === 'B' || normalized === '2') return 1 < optionCount ? 1 : null;
  if (normalized === 'C' || normalized === '3') return 2 < optionCount ? 2 : null;
  if (normalized === 'D' || normalized === '4') return 3 < optionCount ? 3 : null;
  return null;
}

export function parseMcqCsv(csvText: string): ParsedCsvResult {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return {
      questions: [],
      errors: ['The CSV file is empty.'],
      totalDataRows: 0,
    };
  }

  const headerRow = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const hasHeader =
    headerRow.includes('question') ||
    headerRow.includes('optiona') ||
    headerRow.includes('correctanswer');

  const findCol = (aliases: string[], fallbackIdx: number): number => {
    if (!hasHeader) return fallbackIdx;
    const idx = headerRow.findIndex((h) => aliases.includes(h));
    return idx === -1 ? fallbackIdx : idx;
  };

  const qCol = findCol(['question', 'prompt', 'mcq', 'questiontext'], 0);
  const aCol = findCol(['optiona', 'a', 'opt1', 'option1'], 1);
  const bCol = findCol(['optionb', 'b', 'opt2', 'option2'], 2);
  const cCol = findCol(['optionc', 'c', 'opt3', 'option3'], 3);
  const dCol = findCol(['optiond', 'd', 'opt4', 'option4'], 4);
  const ansCol = findCol(['correctanswer', 'answer', 'correct', 'key'], 5);

  const startIdx = hasHeader ? 1 : 0;
  const questions: QuizQuestion[] = [];
  const errors: string[] = [];
  const dataRows = rows.slice(startIdx);

  dataRows.forEach((cols, idx) => {
    const lineNum = startIdx + idx + 1;
    const prompt = (cols[qCol] || '').trim();
    const rawOptions = [
      cols[aCol] || '',
      cols[bCol] || '',
      cols[cCol] || '',
      cols[dCol] || '',
    ].map((o) => o.trim());
    const ansRaw = (cols[ansCol] || '').trim();

    if (prompt.length < 3) {
      errors.push(`Row ${lineNum}: Question text is missing or too short.`);
      return;
    }

    const options = rawOptions.filter(Boolean);
    if (options.length < 2) {
      errors.push(`Row ${lineNum}: At least 2 options are required.`);
      return;
    }

    const correctIndex = parseCorrectAnswerIndex(ansRaw, options.length);
    if (correctIndex === null) {
      errors.push(
        `Row ${lineNum}: Invalid correctAnswer "${ansRaw}" (use A, B, C, D or 1-4).`,
      );
      return;
    }

    if (questions.length >= 200) {
      errors.push(`Row ${lineNum}: Maximum limit of 200 MCQs per quiz reached.`);
      return;
    }

    questions.push({
      id: `q${questions.length + 1}_${Date.now().toString(36).slice(-3)}_${idx}`,
      prompt: prompt.slice(0, 500),
      options: options.map((opt) => opt.slice(0, 240)),
      correctIndex,
    });
  });

  return {
    questions,
    errors,
    totalDataRows: dataRows.length,
  };
}

export function downloadSampleQuizCsv(): void {
  const rows = [
    ['question', 'optionA', 'optionB', 'optionC', 'optionD', 'correctAnswer'],
    [
      'Which HTML tag is used to link an external CSS stylesheet?',
      '<style>',
      '<link>',
      '<script>',
      '<css>',
      'B',
    ],
    [
      'Which HTTP method is typically used to retrieve data from a server?',
      'POST',
      'DELETE',
      'GET',
      'PATCH',
      '3',
    ],
    [
      'What does the DOM property document.hidden indicate?',
      'The tab is not currently visible',
      'The page has no CSS styles',
      'JavaScript execution is paused',
      'The browser window is maximized',
      'A',
    ],
  ];

  const escape = (val: string) => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const csv = `\uFEFF${rows.map((r) => r.map(escape).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'proctorquiz-mcq-template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
