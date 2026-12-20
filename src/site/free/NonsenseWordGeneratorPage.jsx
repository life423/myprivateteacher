import { useState } from 'react';
import { Copy, Printer, Shuffle } from 'lucide-react';
import { buttonClass, focusRing, textLink } from '../../landing/ui.js';
import { Steps } from '../SitePage.jsx';
import { FreeToolFrame, H2, P, Toggle } from './FreeToolFrame.jsx';
import { nonsenseWordsAvailable, pickNonsenseWords, WORD_PATTERNS, WORD_VOWELS } from './freeToolMath.js';

// Free nonsense word generator: pick patterns and vowels, get a fresh list of made-up words
// (from src/site/free/nonsenseWordBank.js), then print it with a score box or copy it.
const COUNTS = [10, 20, 30, 40];

// The first list is the same every time, so the page drawn at build time matches the browser's.
function seeded(seed) {
  let n = seed;
  return () => ((n = (n * 9301 + 49297) % 233280) / 233280);
}

export default function NonsenseWordGeneratorPage() {
  const [patterns, setPatterns] = useState(['cvc']);
  const [vowels, setVowels] = useState(WORD_VOWELS);
  const [count, setCount] = useState(20);
  const [words, setWords] = useState(() => pickNonsenseWords({ patterns: ['cvc'], vowels: WORD_VOWELS, count: 20, random: seeded(7) }));
  const [copied, setCopied] = useState(false);

  const make = (next = {}) => {
    const choice = { patterns, vowels, count, ...next };
    setWords(pickNonsenseWords(choice));
    setCopied(false);
  };
  const flip = (list, item) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const choosePatterns = (next) => { setPatterns(next); make({ patterns: next }); };
  const chooseVowels = (next) => { setVowels(next); make({ vowels: next }); };
  const available = nonsenseWordsAvailable(patterns, vowels);
  const names = WORD_PATTERNS.filter((p) => patterns.includes(p.id)).map((p) => p.name);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(words.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <FreeToolFrame
      id='nonsense-word-generator'
      title='Nonsense word generator'
      intro='Make a fresh list of made-up words for any phonics pattern, to check decoding without memorized words getting in the way. Print it with a score box, or copy it. Free, no sign-up.'
      after={<HowTo />}
    >
      <div className='flex flex-col gap-5'>
        <fieldset>
          <legend className='text-base font-semibold'>Patterns</legend>
          <div className='mt-2 flex flex-wrap gap-2'>
            {WORD_PATTERNS.map((p) => (
              <Toggle key={p.id} on={patterns.includes(p.id)} onClick={() => choosePatterns(flip(patterns, p.id))}>
                {p.name} <span className='text-sm font-normal opacity-75'>{p.example}</span>
              </Toggle>
            ))}
          </div>
        </fieldset>
        <div className='flex flex-wrap items-end gap-x-8 gap-y-5'>
          <fieldset>
            <legend className='text-base font-semibold'>Vowels</legend>
            <div className='mt-2 flex flex-wrap gap-2'>
              {WORD_VOWELS.map((v) => (
                <Toggle key={v} on={vowels.includes(v)} onClick={() => chooseVowels(flip(vowels, v))} className='w-12 justify-center px-0 font-head text-lg'>{v}</Toggle>
              ))}
            </div>
          </fieldset>
          <label className='flex flex-col gap-1.5'>
            <span className='text-base font-semibold'>How many</span>
            <select value={count} onChange={(e) => { const next = Number(e.target.value); setCount(next); make({ count: next }); }} className={`min-h-11 rounded-xl border border-slate-300 bg-white px-3 text-lg ${focusRing}`}>
              {COUNTS.map((n) => <option key={n} value={n}>{n} words</option>)}
            </select>
          </label>
          <button type='button' onClick={() => make()} disabled={!available} className={`${buttonClass('primary')} disabled:cursor-not-allowed disabled:opacity-50`}>
            <Shuffle className='h-5 w-5' aria-hidden='true' /> New list
          </button>
        </div>

        <div aria-live='polite' className='rounded-2xl bg-paper p-5 sm:p-6'>
          {words.length ? (
            <ol className='grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4 lg:grid-cols-5'>
              {words.map((word) => (
                <li key={word} className='font-head text-3xl font-semibold tracking-wide'>{word}</li>
              ))}
            </ol>
          ) : (
            <p className='text-lg text-slate-600'>{patterns.length && vowels.length ? 'No words for this mix yet. Try another vowel or pattern.' : 'Choose at least one pattern and one vowel.'}</p>
          )}
          {words.length > 0 && words.length < count && (
            <p className='mt-4 text-base text-slate-600'>Only {words.length} different words fit these choices. Add a pattern or a vowel for more.</p>
          )}
        </div>

        <div className='flex flex-wrap gap-3'>
          <button type='button' onClick={() => printList(words, names)} disabled={!words.length} className={`${buttonClass('neutral')} disabled:opacity-50`}>
            <Printer className='h-5 w-5' aria-hidden='true' /> Print with a score box
          </button>
          <button type='button' onClick={copy} disabled={!words.length} className={`${buttonClass('neutral')} disabled:opacity-50`}>
            <Copy className='h-5 w-5' aria-hidden='true' /> {copied ? 'Copied' : 'Copy the words'}
          </button>
        </div>
      </div>
    </FreeToolFrame>
  );
}

function printList(words, names) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><title>Nonsense words</title><style>
body{font-family:system-ui,sans-serif;margin:48px;color:#0f172a}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0f172a;padding-bottom:10px}
h1{margin:0;font-size:26px}.sub{color:#6d28d9;font-weight:700;font-size:12px;letter-spacing:.1em;text-transform:uppercase}
.who{font-size:14px;color:#334155;display:grid;gap:10px}.who span{display:inline-block;width:150px;border-bottom:1.5px solid #64748b}
ol{list-style:none;padding:0;margin:28px 0;display:grid;grid-template-columns:repeat(4,1fr);gap:18px 24px}
li{font-size:30px;font-weight:600;letter-spacing:.03em;padding-left:26px;position:relative}
li::before{content:'';position:absolute;left:0;top:50%;width:13px;height:13px;margin-top:-7px;border:1.5px solid #94a3b8;border-radius:3px}
.score{font-size:16px;border:2px solid #cbd5e1;border-radius:12px;padding:12px 16px}.score span{display:inline-block;width:60px;border-bottom:1.5px solid #64748b}
footer{margin-top:28px;font-size:12px;color:#94a3b8}</style>
<header><div><div class="sub">${names.join(' · ')}</div><h1>Nonsense words</h1></div><div class="who"><div>Student <span></span></div><div>Date <span></span></div></div></header>
<ol>${words.map((w) => `<li>${w}</li>`).join('')}</ol>
<div class="score">Read correctly: <span></span> out of ${words.length} &nbsp;&nbsp; Time: <span></span></div>
<footer>Free nonsense word generator at myprivateteacher.com</footer><script>print()</script>`);
  win.document.close();
}

function HowTo() {
  return (
    <>
      <H2>Why nonsense words?</H2>
      <P>A student can know a real word by sight, or guess it. A made-up word can only be read by sounding it out, so it shows whether a phonics pattern is really learned. Many reading screeners use them for the same reason.</P>
      <H2>How to use a list</H2>
      <Steps
        className='mt-5'
        steps={[
          { title: 'Choose the pattern', text: 'Pick the patterns you have taught, and the vowels the student knows. Start with one pattern at a time.' },
          { title: 'Say they are made up', text: 'Tell the student these are not real words, so there is nothing to recognize. Every word can be sounded out.' },
          { title: 'Mark and score', text: 'Tick each word read correctly and note the errors. Print the list to keep the score, or time a minute for fluency.' },
        ]}
      />
      <H2>How the words are chosen</H2>
      <P>Every word follows the usual spelling of its pattern, so a student who knows the pattern can read it. Words are left out if they are real English words, sound like real words (like rane for rain), are common first names, or look like rude words.</P>
      <P>
        Want ready-made lists to print? Get the free{' '}
        <a href='/resources/nonsense-word-lists.pdf' download className={textLink}>nonsense word lists by pattern</a> (PDF), six lists with a score box on each.
      </P>
    </>
  );
}
