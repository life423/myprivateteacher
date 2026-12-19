// The choices a tutor taps to make a progress report, and the fixed form every report takes.
// Shared by the reports page and the server so both read a report the same way.
export const SKILL_LEVELS = [
  { id: 'introduced', label: 'Introduced' },
  { id: 'practising', label: 'Practising' },
  { id: 'secure', label: 'Secure' },
];
export const SKILLS = [
  'Letter sounds', 'Short vowels', 'Consonant blends', 'Digraphs (sh, ch, th)', 'Silent e', 'Vowel teams',
  'R-controlled vowels', 'Syllable division', 'Sight words', 'Reading fluency', 'Spelling', 'Comprehension', 'Handwriting',
];
export const PROGRESS = [
  { id: 'excellent', label: 'Excellent progress' },
  { id: 'good', label: 'Good progress' },
  { id: 'steady', label: 'Steady progress' },
  { id: 'support', label: 'Needs more support' },
];
export const STRENGTHS = ['Works hard', 'Positive attitude', 'Confident reader', 'Self-corrects', 'Good listener', 'Strong memory', 'Asks questions', 'Improving focus'];
export const FOCUS = ['Blending sounds', 'Decoding longer words', 'Spelling patterns', 'Reading speed', 'Letter reversals', 'Attention and focus', 'Confidence', 'Reading at home'];
// Sound marks from lesson notes become skill levels.
export const SOUND_TO_LEVEL = { new: 'introduced', working: 'practising', secure: 'secure' };

// The parts the writing helper writes, in the order they appear on the form.
export const SECTIONS = [
  { id: 'summary', label: 'Summary', list: false },
  { id: 'strengths', label: 'Strengths', list: true },
  { id: 'workingOn', label: 'Working on next', list: true },
  { id: 'home', label: 'How to help at home', list: true },
];
export const MAX_SKILLS = 24;
export const MAX_ITEMS = 5;
export const MAX_SUMMARY = 1200;
export const MAX_ITEM = 300;

const text = (value, max) => (typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, max) : '');
const pick = (values, allowed) => (Array.isArray(values) ? [...new Set(values.filter((value) => allowed.includes(value)))] : []);

export function cleanSkills(value) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.flatMap((item) => {
    const name = text(item?.name, 60);
    const key = name.toLowerCase();
    if (!name || seen.has(key) || !SKILL_LEVELS.some((level) => level.id === item?.level)) return [];
    seen.add(key);
    return [{ name, level: item.level }];
  }).slice(0, MAX_SKILLS);
}

export function cleanChoices(input = {}) {
  return {
    progress: PROGRESS.some((item) => item.id === input.progress) ? input.progress : null,
    skills: cleanSkills(input.skills),
    strengths: pick(input.strengths, STRENGTHS),
    focus: pick(input.focus, FOCUS),
    extra: text(input.extra, 2000),
    useNotes: input.useNotes !== false,
  };
}

export function cleanSections(input = {}) {
  const list = (value) => (Array.isArray(value) ? value.map((item) => text(item, MAX_ITEM)).filter(Boolean).slice(0, MAX_ITEMS) : []);
  return { summary: text(input.summary, MAX_SUMMARY), strengths: list(input.strengths), workingOn: list(input.workingOn), home: list(input.home) };
}

export const levelLabel = (id) => SKILL_LEVELS.find((level) => level.id === id)?.label || '';
export const progressLabel = (id) => PROGRESS.find((item) => item.id === id)?.label || '';
