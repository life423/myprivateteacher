// Draws the free printables on /resources (shared/freeResources.js): each one as a Letter PDF in
// public/resources/<id>.pdf, and a preview of its first page as public/resources/<id>.webp for
// its card. The lesson plan's boxes become form fields, so it can be typed in as well as printed.
// Every page carries a small footer back to the site, naming the reviewer once Donna has checked it.
// Run: node scripts/make-free-resources.mjs [--browser msedge] [--only <id>]
// Then: node scripts/make-resource-pages.mjs (the page pictures the preview reader shows).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  FREE_RESOURCES, REVIEWER, DYSLEXIA_NEXT_STEPS, DYSLEXIA_SIGNS, LESSON_PARTS, NONSENSE_WORDS, SCOPE_AND_SEQUENCE, SENTENCE_LADDERS, SPELLING_ANSWERS, SPELLING_PRACTICE, SPELLING_RULES, SYLLABLE_SORT, SYLLABLE_TYPES,
} from '../shared/freeResources.js';

const args = process.argv.slice(2);
const browserChannel = args.includes('--browser') ? args[args.indexOf('--browser') + 1] : undefined;
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'public/resources'); // served as /resources/<id>.pdf and .webp
mkdirSync(out, { recursive: true });
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2')).toString('base64');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// A box that becomes a form field: data-field names it, data-multi lets it wrap.
// Multi-line boxes are ruled for handwriting (real lines: PDF printing drops thin gradients).
const field = (name, { multi = false, cls = '' } = {}) => `<span class="field ${cls}" data-field="${name}"${multi ? ' data-multi' : ''}>${multi ? '<i></i>'.repeat(30) : ''}</span>`;

const css = `
@font-face { font-family: Lexend; src: url(data:font/woff2;base64,${font}) format('woff2'); font-weight: 100 900; }
* { box-sizing: border-box; }
html, body { margin: 0; }
@page { size: letter; margin: 0; }
.sheet { -webkit-print-color-adjust: exact; print-color-adjust: exact; break-after: page; overflow: hidden; width: 850px; height: 1100px; padding: 46px 54px 30px; font-family: Lexend, sans-serif; color: #0f172a; background: #fff; display: flex; flex-direction: column; }
header { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; border-bottom: 3px solid #0f172a; padding-bottom: 10px; }
.tag { font-size: 12px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: #6d28d9; }
h1 { margin: 3px 0 0; font-size: 30px; line-height: 1.1; font-weight: 800; letter-spacing: -.01em; }
.who { display: grid; grid-template-columns: auto auto; gap: 8px 14px; font-size: 12.5px; color: #334155; }
.who label { display: flex; align-items: flex-end; gap: 6px; }
.who .field { width: 128px; height: 20px; border-bottom: 1.5px solid #64748b; }
main { flex: 1; display: flex; flex-direction: column; }
.intro { margin: 12px 0 10px; font-size: 12.5px; line-height: 1.5; color: #475569; }
.focus { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: 10px; margin-bottom: 10px; }
.focus div { border: 2px solid #6d28d9; border-radius: 10px; padding: 6px 9px 4px; background: #faf8ff; }
.focus b, .note b { display: block; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: #6d28d9; }
.focus .field { display: block; height: 26px; }
.parts { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 12px; }
.parts th { text-align: left; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; padding: 0 8px 4px; }
.parts td { border-top: 1.5px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
.parts tr:last-child td { border-bottom: 1.5px solid #cbd5e1; }
.parts .part { width: 190px; }
.parts .part strong { display: block; font-size: 13.5px; }
.parts .part small { display: block; color: #64748b; font-size: 10.5px; line-height: 1.35; margin-top: 2px; }
.parts .min { width: 46px; text-align: center; color: #475569; }
.parts .min .field { display: block; height: 22px; margin-top: 2px; border-bottom: 1.5px solid #cbd5e1; }
.parts .plan .field { display: block; height: 64px; }
.field[data-multi] { overflow: hidden; } .field[data-multi] i { display: block; height: 21px; border-bottom: 1px solid #e2e8f0; }
.note .field[data-multi] i { height: 26px; }
.parts .done { width: 40px; text-align: center; }
.check { display: inline-block; width: 18px; height: 18px; border: 2px solid #94a3b8; border-radius: 5px; margin-top: 4px; }
.notes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; flex: 1; }
.note { border: 2px solid #cbd5e1; border-radius: 12px; padding: 9px 12px; display: flex; flex-direction: column; }
.note.wide { grid-column: span 2; }
.note p { margin: 2px 0 6px; font-size: 11.5px; color: #64748b; }
.note .field { flex: 1 1 0; display: block; min-height: 60px; }
.app { margin-top: 12px; display: flex; align-items: center; gap: 14px; border-radius: 12px; background: #f5f3ff; padding: 11px 14px; font-size: 12px; color: #3b0764; }
.app strong { font-size: 13px; }
.tiles { display: flex; gap: 4px; }
.tiles span { width: 26px; height: 30px; border-radius: 6px; display: grid; place-items: center; font-weight: 700; font-size: 15px; border: 1.5px solid #cbd5e1; border-bottom-width: 3px; background: #fff; }
.tiles span.v { background: #fcd34d; border-color: #d97706; }
.stage { margin-top: 12px; }
.stage h2 { margin: 0 0 4px; display: flex; align-items: center; gap: 8px; font-size: 14.5px; }
.stage h2 i { font-style: normal; width: 22px; height: 22px; border-radius: 50%; background: #6d28d9; color: #fff; display: grid; place-items: center; font-size: 11.5px; }
.seq { width: 100%; border-collapse: collapse; font-size: 11.5px; }
.seq th { text-align: left; font-size: 9.5px; letter-spacing: .08em; text-transform: uppercase; color: #64748b; padding: 2px 6px; }
.seq td { border-top: 1px solid #e2e8f0; padding: 5px 6px; vertical-align: middle; }
.seq .skill { width: 32%; font-weight: 600; }
.seq .how { width: 30%; color: #475569; }
.seq .eg { color: #334155; }
.seq .ok { width: 54px; text-align: center; }
.seq .ready { display: inline-block; font-size: 9px; font-weight: 700; color: #6d28d9; background: #f5f3ff; border-radius: 6px; padding: 1px 5px; margin-left: 4px; vertical-align: 1px; }
.log .seq td { height: 34px; padding: 0 6px; } .log .seq .d { width: 18%; } .log .seq .s { width: 34%; } .log .field { display: block; height: 30px; }
footer { margin-top: 10px; display: flex; justify-content: space-between; font-size: 10.5px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 8px; }
footer b { color: #6d28d9; font-weight: 600; }
.lists { display: grid; gap: 14px; flex: 1; }
.list { border: 2px solid #cbd5e1; border-radius: 14px; padding: 10px 16px 12px; display: flex; flex-direction: column; }
.list-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.list-head h2 { margin: 0; font-size: 15px; }
.score { display: flex; gap: 12px; font-size: 11.5px; color: #475569; }
.score label { display: flex; align-items: flex-end; gap: 4px; }
.score .field { width: 64px; height: 18px; border-bottom: 1.5px solid #94a3b8; }
.nw { flex: 1; display: grid; grid-template-columns: repeat(5, 1fr); gap: 2px 10px; margin-top: 8px; align-content: space-around; }
.nw span { font-size: 25px; font-weight: 600; letter-spacing: .03em; padding: 3px 0 3px 22px; position: relative; }
.nw span::before { content: ''; position: absolute; left: 0; top: 50%; width: 12px; height: 12px; margin-top: -6px; border: 1.5px solid #cbd5e1; border-radius: 3px; }
.ladders { display: grid; gap: 10px; flex: 1; align-content: space-evenly; }
.ladder2 { border-left: 5px solid #fcd34d; padding: 2px 0 2px 14px; }
.ladder2 h2 { margin: 0 0 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #6d28d9; }
.rung2 { display: flex; align-items: center; gap: 12px; font-size: 21px; line-height: 1.6; }
.rung2 .check { width: 17px; height: 17px; margin: 0; flex: none; border-radius: 4px; }
.chart { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: 12px; flex: 1; }
.card { display: flex; flex-direction: column; justify-content: center; }
.card { border: 2px solid #cbd5e1; border-radius: 14px; padding: 12px 14px; }
.card h2 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 17px; }
.card h2 i { font-style: normal; width: 24px; height: 24px; border-radius: 50%; background: #6d28d9; color: #fff; display: grid; place-items: center; font-size: 12px; flex: none; }
.card p { margin: 8px 0 10px; font-size: 14px; line-height: 1.45; color: #334155; }
.egs { display: flex; flex-wrap: wrap; gap: 6px; }
.egs span { font-size: 16px; font-weight: 600; background: #fef3c7; border-radius: 8px; padding: 3px 9px; }
.chart.big .card { padding: 18px 22px; } .chart.big .card h2 { font-size: 24px; } .chart.big .card p { font-size: 16px; } .chart.big .egs span { font-size: 20px; padding: 4px 12px; }
.sortgrid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; flex: 1; }
.sortbank { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 14px; border: 2px solid #0f172a; border-radius: 14px; padding: 12px; font-size: 22px; font-weight: 600; margin-bottom: 14px; }
.sortcol { border: 2px solid #cbd5e1; border-radius: 12px; padding: 8px 8px 0; display: flex; flex-direction: column; }
.sortcol b { font-size: 12.5px; text-align: center; padding-bottom: 6px; border-bottom: 1.5px solid #cbd5e1; }
.sortcol .field { display: block; flex: 1 1 0; min-height: 100px; }
.sortcol .field[data-multi] i { height: 34px; }
.practice { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: 1fr; gap: 4px 26px; flex: 1; }
.practice div { display: flex; align-items: center; gap: 10px; font-size: 22px; border-bottom: 1px solid #e2e8f0; padding: 5px 0; }
.practice .n { width: 22px; font-size: 12px; color: #64748b; }
.practice .q { width: 150px; white-space: nowrap; font-weight: 600; letter-spacing: .02em; }
.practice .opts { font-size: 12px; color: #64748b; width: 74px; }
.practice .field { flex: 1; height: 30px; border-bottom: 1.5px solid #94a3b8; }
.signs { display: grid; gap: 8px; flex: 1; align-content: start; }
.age { border: 2px solid #cbd5e1; border-radius: 14px; padding: 7px 14px 6px; }
.age h2 { margin: 0 0 4px; font-size: 15px; color: #6d28d9; }
.sign { display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; line-height: 1.4; padding: 3px 0; }
.sign .check { flex: none; margin-top: 0; width: 17px; height: 17px; border-radius: 4px; }
.notdx { margin-top: 10px; border-radius: 12px; background: #fef3c7; padding: 10px 14px; font-size: 12.5px; line-height: 1.45; color: #78350f; }
.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
.steps div { border: 2px solid #cbd5e1; border-radius: 12px; padding: 10px 13px; }
.steps h2 { margin: 0 0 4px; display: flex; align-items: center; gap: 8px; font-size: 14.5px; }
.steps h2 i { font-style: normal; width: 22px; height: 22px; border-radius: 50%; background: #6d28d9; color: #fff; display: grid; place-items: center; font-size: 11.5px; flex: none; }
.steps p { margin: 0; font-size: 12.5px; line-height: 1.45; color: #334155; }
.answers { margin-top: 10px; font-size: 10.5px; color: #94a3b8; transform: rotate(180deg); text-align: right; }`;

let reviewed = true; // set for each resource as it is drawn
const footer = (n, total) => `<footer><span>${reviewed ? `Reviewed by <b>${esc(REVIEWER)}</b> · ` : ''}Free from <b>myprivateteacher.com</b></span><span>Page ${n} of ${total}</span></footer>`;
const who = (pairs) => `<div class="who">${pairs.map(([label, name]) => `<label>${label}${field(name)}</label>`).join('')}</div>`;

const lessonPlan = () => [
  `<section class="sheet">
<header><div><div class="tag">Free lesson plan template</div><h1>Orton-Gillingham lesson plan</h1></div>
${who([['Student', 'student'], ['Date', 'date'], ['Lesson', 'lesson'], ['Tutor', 'tutor']])}</header>
<main>
<p class="intro">One plan for a multisensory reading lesson. Keep the same order every lesson, write what you will use in each part, and tick it when it is done.</p>
<div class="focus"><div><b>New concept</b>${field('concept')}</div><div><b>Key word</b>${field('keyword')}</div><div><b>Review</b>${field('review')}</div></div>
<table class="parts"><thead><tr><th>Part</th><th>Min</th><th>What I will use</th><th>Done</th></tr></thead><tbody>
${LESSON_PARTS.map(([name, how, min], i) => `<tr><td class="part"><strong>${esc(name)}</strong><small>${esc(how)}</small></td>
<td class="min">${esc(min)}${field(`minutes-${i + 1}`)}</td><td class="plan">${field(`part-${i + 1}`, { multi: true })}</td><td class="done"><span class="check" data-check></span></td></tr>`).join('')}
</tbody></table>
</main>${footer(1, 2)}</section>`,
  `<section class="sheet">
<header><div><div class="tag">After the lesson</div><h1>Notes and next lesson</h1></div>${who([['Student', 'student-2'], ['Date', 'date-2']])}</header>
<main>
<p class="intro">Write these while the lesson is fresh. They turn into the plan for next time.</p>
<div class="notes">
<div class="note"><b>Sounds and words to reteach</b><p>Errors in reading and spelling, exactly as written or said.</p>${field('reteach', { multi: true })}</div>
<div class="note"><b>What went well</b><p>Patterns the student now reads or spells without help.</p>${field('went-well', { multi: true })}</div>
<div class="note"><b>Tricky words</b><p>Learned, still learning.</p>${field('tricky', { multi: true })}</div>
<div class="note"><b>For the family</b><p>Practice to do at home this week.</p>${field('home', { multi: true })}</div>
<div class="note wide"><b>Next lesson</b><p>New concept, review cards, words and sentences for dictation.</p>${field('next', { multi: true })}</div>
</div>
<div class="app"><div class="tiles"><span>s</span><span class="v">a</span><span>t</span></div><div><strong>Teaching online?</strong> Plan this lesson in My Private Teacher and teach it live: letter tiles, sound boxes, writing lines and video on one shared board. myprivateteacher.com</div></div>
</main>${footer(2, 2)}</section>`,
];

const scope = () => {
  let n = 0;
  const stage = ({ stage, skills }) => `<div class="stage"><h2><i>${++n}</i>${esc(stage)}</h2>
<table class="seq"><thead><tr><th>Skill</th><th>What to know</th><th>Example words</th><th>Mastered</th></tr></thead><tbody>
${skills.map(([skill, how, eg, ready]) => `<tr><td class="skill">${esc(skill)}${ready ? '<span class="ready">Ready lesson</span>' : ''}</td><td class="how">${esc(how)}</td><td class="eg">${esc(eg)}</td><td class="ok"><span class="check" data-check></span></td></tr>`).join('')}
</tbody></table></div>`;
  const half = 4;
  return [
    `<section class="sheet">
<header><div><div class="tag">Free scope and sequence</div><h1>Phonics scope and sequence</h1></div>${who([['Student', 'student'], ['Started', 'started']])}</header>
<main><p class="intro">One order for teaching reading and spelling, from first sounds to longer words. Teach each skill until it is solid in reading and spelling, then move on and keep reviewing. If you follow a published program, keep its order: this is a guide, not a replacement.</p>
${SCOPE_AND_SEQUENCE.slice(0, half).map(stage).join('')}</main>${footer(1, 2)}</section>`,
    `<section class="sheet">
<header><div><div class="tag">Free scope and sequence</div><h1>Phonics scope and sequence, continued</h1></div></header>
<main>${SCOPE_AND_SEQUENCE.slice(half).map(stage).join('')}
<div class="stage log"><h2>Review log</h2>
<table class="seq"><thead><tr><th>Date</th><th>Skill reviewed</th><th>How it went</th></tr></thead><tbody>
${Array.from({ length: 7 }, (_, i) => `<tr><td class="d">${field(`log-date-${i + 1}`)}</td><td class="s">${field(`log-skill-${i + 1}`)}</td><td>${field(`log-notes-${i + 1}`)}</td></tr>`).join('')}
</tbody></table></div>
<div style="flex:1"></div>
<div class="app"><div class="tiles"><span>sh</span><span class="v">i</span><span>p</span></div><div><strong>"Ready lesson"</strong> marks a step with a ready-made lesson in My Private Teacher: words, sound boxes, a worksheet and a game, ready to teach live online. myprivateteacher.com</div></div>
</main>${footer(2, 2)}</section>`,
  ];
};

const top = (tag, title, pairs) => `<header><div><div class="tag">${tag}</div><h1>${title}</h1></div>${pairs ? who(pairs) : ''}</header>`;

const nonsense = () => {
  const list = ({ pattern, words }, i) => `<div class="list"><div class="list-head"><h2>${i + 1}. ${esc(pattern)}</h2>
<div class="score"><label>Date${field(`date-${i + 1}`)}</label><label>Correct${field(`score-${i + 1}`)}/ 20</label></div></div>
<div class="nw">${words.map((w) => `<span>${esc(w)}</span>`).join('')}</div></div>`;
  const page = (lists, n) => `<section class="sheet">${top('Free nonsense word lists', n === 1 ? 'Nonsense words by pattern' : 'Nonsense words, continued', [['Student', `student-${n}`]])}
<main>${n === 1 ? '<p class="intro">Made-up words show whether a student can decode a pattern, not just remember a word. The student reads across; tick each word read correctly, then write the score. Time a minute if you track fluency.</p>' : ''}
<div class="lists">${lists.join('')}</div></main>${footer(n, 2)}</section>`;
  const lists = NONSENSE_WORDS.map(list);
  return [page(lists.slice(0, 3), 1), page(lists.slice(3), 2)];
};

const ladders = () => {
  const ladder = ({ pattern, rungs }) => `<div class="ladder2"><h2>${esc(pattern)}</h2>${rungs.map((r) => `<div class="rung2"><span class="check" data-check></span>${esc(r)}</div>`).join('')}</div>`;
  const page = (items, n) => `<section class="sheet">${top('Free decodable sentence ladders', n === 1 ? 'Decodable sentence ladders' : 'Sentence ladders, continued', [['Student', `student-${n}`], ['Date', `date-${n}`]])}
<main>${n === 1 ? '<p class="intro">Read each rung, then the next: every rung adds a little more. Each ladder keeps to one pattern. Preview the tricky words first: the, a, to, of, has, is, his, and, with.</p>' : ''}
<div class="ladders">${items.join('')}</div>
${n === 2 ? '<div class="app"><div class="tiles"><span>sh</span><span class="v">i</span><span>p</span></div><div><strong>Next step:</strong> have the student write the top rung from dictation. In My Private Teacher you can do that live on handwriting lines. myprivateteacher.com</div></div>' : ''}
</main>${footer(n, 2)}</section>`;
  const items = SENTENCE_LADDERS.map(ladder);
  return [page(items.slice(0, 5), 1), page(items.slice(5), 2)];
};

const card = ({ name, rule, examples }, i) => `<div class="card"><h2><i>${i + 1}</i>${esc(name)}</h2><p>${esc(rule)}</p><div class="egs">${examples.map((e) => `<span>${esc(e)}</span>`).join('')}</div></div>`;

const syllables = () => [
  `<section class="sheet">${top('Free phonics chart', 'The six syllable types')}
<main><p class="intro">Every syllable has one vowel sound. Knowing the six types tells a reader what sound the vowel makes, and where to split a longer word.</p>
<div class="chart big">${SYLLABLE_TYPES.map(card).join('')}</div>
<div class="app"><div class="tiles"><span>r</span><span class="v">o</span><span>b</span><span class="v">o</span><span>t</span></div><div><strong>Split it, then read it:</strong> ro · bot is open + closed. myprivateteacher.com has free online sound boxes and letter tiles for this.</div></div>
</main>${footer(1, 2)}</section>`,
  `<section class="sheet">${top('Practice', 'Sort the syllables', [['Student', 'student'], ['Date', 'date']])}
<main><p class="intro">Read each syllable. Write it under its type.</p>
<div class="sortbank">${SYLLABLE_SORT.map((w) => `<span>${esc(w)}</span>`).join('')}</div>
<div class="sortgrid">${SYLLABLE_TYPES.map((t, i) => `<div class="sortcol"><b>${esc(t.name)}</b>${field(`sort-${i + 1}`, { multi: true })}</div>`).join('')}</div>
</main>${footer(2, 2)}</section>`,
];

const spelling = () => [
  `<section class="sheet">${top('Free phonics chart', 'Spelling rules chart')}
<main><p class="intro">Eight rules that explain most of the spellings students ask about. Teach one at a time, with lots of words, and keep the chart in sight.</p>
<div class="chart">${SPELLING_RULES.map(card).join('')}</div>
</main>${footer(1, 2)}</section>`,
  `<section class="sheet">${top('Practice', 'Which spelling?', [['Student', 'student'], ['Date', 'date']])}
<main><p class="intro">Write the whole word. Where two spellings are shown, choose one. Where an ending is shown, add it and use the rules.</p>
<div class="practice">${SPELLING_PRACTICE.map(([q, opts], i) => `<div><span class="n">${i + 1}.</span><span class="q">${esc(q)}</span><span class="opts">${opts.length ? esc(opts.join(' or ')) : ''}</span>${field(`answer-${i + 1}`)}</div>`).join('')}</div>
<div class="app"><div class="tiles"><span>du</span><span class="v">ck</span></div><div><strong>Spelling with tiles:</strong> build each word with letter tiles before writing it. Free online letter tiles at myprivateteacher.com</div></div>
<p class="answers">Answers: ${SPELLING_ANSWERS.map((a, i) => `${i + 1}. ${a}`).join('  ')}</p>
</main>${footer(2, 2)}</section>`,
];

const parentChecklist = () => [
  `<section class="sheet">${top('Free checklist for parents', 'Signs of dyslexia', [['Child', 'child'], ['Date', 'date']])}
<main><p class="intro">Tick the signs you have noticed more than once. Most children show one or two of these now and then. Several signs that last, especially with a family history, are worth talking about with your child's teacher or a specialist.</p>
<div class="signs">${DYSLEXIA_SIGNS.map(({ age, signs }) => `<div class="age"><h2>${esc(age)}</h2>${signs.map((sign) => `<div class="sign"><span class="check" data-check></span>${esc(sign)}</div>`).join('')}</div>`).join('')}</div>
<p class="notdx"><b>This is not a test.</b> It cannot tell you whether a child has dyslexia. Only a full evaluation by a qualified professional can. Use it to write down what you see, and take it with you.</p>
</main>${footer(1, 2)}</section>`,
  `<section class="sheet">${top('What to do next', 'Next steps and notes', [['Child', 'child-2']])}
<main><p class="intro">Dyslexia is common, and children with dyslexia can learn to read well with the right teaching. The sooner it starts, the easier it is.</p>
<div class="steps">${DYSLEXIA_NEXT_STEPS.map(([title, text], i) => `<div><h2><i>${i + 1}</i>${esc(title)}</h2><p>${esc(text)}</p></div>`).join('')}</div>
<div class="notes">
<div class="note"><b>What I noticed</b><p>Examples, in your child's words or in their writing.</p>${field('noticed', { multi: true })}</div>
<div class="note"><b>When and how often</b><p>At home, at school, with homework.</p>${field('when', { multi: true })}</div>
<div class="note wide"><b>Questions for the teacher or evaluator</b><p>Write them here so you remember them at the meeting.</p>${field('questions', { multi: true })}</div>
</div>
<div class="app"><div class="tiles"><span>r</span><span class="v">ea</span><span>d</span></div><div><strong>Finding a tutor?</strong> Many dyslexia tutors teach online now. See how an online reading lesson works at myprivateteacher.com</div></div>
</main>${footer(2, 2)}</section>`,
];

const PAGES = {
  'signs-of-dyslexia-checklist': parentChecklist,
  'orton-gillingham-lesson-plan-template': lessonPlan,
  'phonics-scope-and-sequence': scope,
  'nonsense-word-lists': nonsense,
  'decodable-sentence-ladders': ladders,
  'syllable-types-chart': syllables,
  'spelling-rules-chart': spelling,
};
const PX_TO_PT = 0.72; // 850 css px is 8.5 in: 612 pt

const browser = await chromium.launch({ channel: browserChannel });
try {
  const tab = await browser.newPage({ viewport: { width: 850, height: 1100 }, deviceScaleFactor: 2 });
  for (const resource of FREE_RESOURCES.filter((r) => r.kind === 'pdf' && (!only || r.id === only))) {
    reviewed = resource.reviewed;
    const sheets = PAGES[resource.id]();
    if (sheets.length !== resource.pages) throw new Error(`${resource.id}: ${sheets.length} pages, catalog says ${resource.pages}`);
    await tab.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${sheets.join('')}</body></html>`, { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    const overflow = await tab.evaluate(() => [...document.querySelectorAll('.sheet')].some((s) => s.scrollHeight > s.clientHeight + 1));
    if (overflow) throw new Error(`${resource.id}: a page runs over`);
    // Each box's place on its page, for the form fields.
    const boxes = await tab.evaluate(() => [...document.querySelectorAll('.field')].map((el) => {
      const sheet = el.closest('.sheet');
      const r = el.getBoundingClientRect();
      const s = sheet.getBoundingClientRect();
      return { name: el.dataset.field, multi: 'multi' in el.dataset, page: [...document.querySelectorAll('.sheet')].indexOf(sheet), x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    }));
    // The preview: the first page, as WebP, 600 px wide (1200 for sharp screens is not needed on a card).
    const png = await tab.locator('.sheet').first().screenshot({ type: 'png' });
    const webp = await tab.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: 680, height: 880 });
      canvas.getContext('2d').drawImage(img, 0, 0, 680, 880);
      return canvas.toDataURL('image/webp', 0.82).split(',')[1];
    }, png.toString('base64'));
    writeFileSync(join(out, `${resource.id}.webp`), Buffer.from(webp, 'base64'));

    const printed = await tab.pdf({ format: 'Letter', scale: 816 / 850, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    const doc = await PDFDocument.load(printed);
    doc.setTitle(`${resource.title} · My Private Teacher`);
    doc.setAuthor('My Private Teacher');
    doc.setSubject(resource.line);
    doc.setKeywords(resource.category === 'for-parents' ? ['dyslexia', 'signs of dyslexia', 'checklist', 'parents', 'myprivateteacher.com'] : ['Orton-Gillingham', 'structured literacy', 'dyslexia', 'phonics', 'myprivateteacher.com']);
    doc.setCreator('myprivateteacher.com');
    if (doc.getPageCount() !== resource.pages) throw new Error(`${resource.id}: PDF has ${doc.getPageCount()} pages`);
    const form = doc.getForm();
    const helv = await doc.embedFont(StandardFonts.Helvetica);
    for (const box of boxes) {
      const page = doc.getPage(box.page);
      const text = form.createTextField(box.name);
      if (box.multi) text.enableMultiline();
      text.addToPage(page, { x: box.x * PX_TO_PT, y: 792 - (box.y + box.h) * PX_TO_PT, width: box.w * PX_TO_PT, height: box.h * PX_TO_PT, borderWidth: 0, borderColor: undefined, backgroundColor: undefined, font: helv }); // no box or fill, so the page's own lines show
      text.setFontSize(box.multi ? 9 : 10);
    }
    // The Done and Mastered boxes tick on screen too.
    const checks = await tab.evaluate(() => [...document.querySelectorAll('[data-check]')].map((el) => {
      const sheet = el.closest('.sheet');
      const r = el.getBoundingClientRect();
      const s = sheet.getBoundingClientRect();
      return { page: [...document.querySelectorAll('.sheet')].indexOf(sheet), x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
    }));
    checks.forEach((box, i) => {
      const check = form.createCheckBox(`done-${i + 1}`);
      check.addToPage(doc.getPage(box.page), { x: box.x * PX_TO_PT, y: 792 - (box.y + box.h) * PX_TO_PT, width: box.w * PX_TO_PT, height: box.h * PX_TO_PT, borderWidth: 0, borderColor: undefined, backgroundColor: undefined, textColor: rgb(0.43, 0.16, 0.85) });
      check.uncheck();
    });
    form.updateFieldAppearances(helv);
    writeFileSync(join(out, `${resource.id}.pdf`), await doc.save());
    console.log(`${resource.id}: ${boxes.length} text fields, ${checks.length} tick boxes`);
  }
} finally {
  await browser.close();
}
