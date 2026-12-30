import type { QuizQuestion } from '../types';

export interface SampleQuizSeed {
  id: string;
  title: string;
  subject: string;
  description: string;
  durationSeconds: number;
  questions: QuizQuestion[];
}

export const SAMPLE_QUIZZES: SampleQuizSeed[] = [
  {
    id: 'quiz_web_fundamentals',
    title: 'Web Platform & Browser APIs',
    subject: 'Computer Science',
    description:
      'Covers the Page Visibility API, HTTP semantics, DOM lifecycle events, and client-side storage behavior.',
    durationSeconds: 300,
    questions: [
      {
        id: 'q1',
        prompt: 'Which DOM property reports whether a browser tab is currently hidden from the user?',
        options: ['document.hidden', 'window.blurred', 'navigator.inactive', 'screen.concealed'],
        correctIndex: 0,
      },
      {
        id: 'q2',
        prompt: 'Which event fires reliably when the user switches tabs or minimizes the browser window?',
        options: ['visibilitychange', 'resize', 'mousedown', 'focusin'],
        correctIndex: 0,
      },
      {
        id: 'q3',
        prompt: 'Why might an assessment avoid window.blur for anti-cheat detection?',
        options: [
          'Browser side panels take focus without hiding the page',
          'window.blur only works on mobile devices',
          'window.blur prevents CSS animations from running',
          'window.blur deletes session storage entries',
        ],
        correctIndex: 0,
      },
      {
        id: 'q4',
        prompt: 'Which event fires when the browser navigates away from or closes a document?',
        options: ['pagehide', 'scrollend', 'dblclick', 'pointerenter'],
        correctIndex: 0,
      },
      {
        id: 'q5',
        prompt: 'Which HTTP status code indicates that a request succeeded and created a new resource?',
        options: ['200 OK', '201 Created', '204 No Content', '304 Not Modified'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'quiz_data_structures',
    title: 'Data Structures & Complexity',
    subject: 'Algorithms',
    description:
      'Short timed check on time complexity, stacks, queues, hash maps, and balanced binary search trees.',
    durationSeconds: 240,
    questions: [
      {
        id: 'q1',
        prompt: 'What is the average-case time complexity of searching for a key in a hash table?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correctIndex: 0,
      },
      {
        id: 'q2',
        prompt: 'Which data structure follows the Last-In, First-Out (LIFO) ordering rule?',
        options: ['Queue', 'Stack', 'Min-Heap', 'Adjacency List'],
        correctIndex: 1,
      },
      {
        id: 'q3',
        prompt: 'What is the worst-case time complexity of binary search on a sorted array of n items?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'],
        correctIndex: 1,
      },
      {
        id: 'q4',
        prompt: 'Which traversal of a binary search tree visits keys in ascending sorted order?',
        options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'quiz_statistics_intro',
    title: 'Applied Probability & Statistics',
    subject: 'Mathematics',
    description:
      'Evaluates understanding of distributions, variance, conditional probability, and sampling concepts.',
    durationSeconds: 180,
    questions: [
      {
        id: 'q1',
        prompt: 'Which measure of central tendency is least affected by extreme outliers?',
        options: ['Arithmetic mean', 'Median', 'Range', 'Variance'],
        correctIndex: 1,
      },
      {
        id: 'q2',
        prompt: 'If two events A and B are independent, what is P(A and B)?',
        options: ['P(A) + P(B)', 'P(A) × P(B)', 'P(A) / P(B)', '1 − P(A)'],
        correctIndex: 1,
      },
      {
        id: 'q3',
        prompt: 'In a standard normal distribution, what is the value of the standard deviation?',
        options: ['0', '0.5', '1', '2'],
        correctIndex: 2,
      },
    ],
  },
];
