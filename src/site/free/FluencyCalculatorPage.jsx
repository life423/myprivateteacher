import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import { buttonClass, focusRing, textLink } from '../../landing/ui.js';
import { Steps, Ticks } from '../SitePage.jsx';
import { FreeToolFrame, H2, NumberField, num, P } from './FreeToolFrame.jsx';
import { ACCURACY_BANDS, accuracyBand, fluency } from './freeToolMath.js';

// Free reading fluency calculator: words correct per minute (WCPM) and accuracy from one timed
// reading, a stopwatch that can stop itself at one minute, and a record of readings kept in
// this browser only.
const RECORD_KEY = 'mpt-fluency-record';
const NORMS = 'https://www.readingrockets.org/topics/fluency/articles/fluency-norms-chart-2017-update';

export default function FluencyCalculatorPage() {
  const [words, setWords] = useState('');
  const [errors, setErrors] = useState('0');
  const [minutes, setMinutes] = useState('1');
  const [seconds, setSeconds] = useState('0');
  const result = fluency({ words: num(words), errors: num(errors || '0'), seconds: num(minutes || '0') * 60 + num(seconds || '0') });
  const band = result && accuracyBand(result.accuracy);

  const setTime = useCallback((total) => {
    setMinutes(String(Math.floor(total / 60)));
    setSeconds(String(total % 60));
  }, []);

  return (
    <FreeToolFrame
      id='reading-fluency-calculator'
      title='Reading fluency calculator'
      intro='Time a student reading a passage aloud, count the words and the errors, and get words correct per minute (WCPM) and accuracy. Free, and nothing to sign up for.'
      after={<HowTo />}
    >
      <div className='grid gap-8 lg:grid-cols-[1fr_minmax(0,22rem)]'>
        <div className='flex flex-col gap-5'>
          <Stopwatch onStop={setTime} />
          <div className='grid gap-4 sm:grid-cols-2'>
            <NumberField id='fl-words' label='Words read' hint='Every word the student reached' value={words} onChange={setWords} />
            <NumberField id='fl-errors' label='Errors' hint='Words read wrong or skipped' value={errors} onChange={setErrors} />
          </div>
          <fieldset className='grid grid-cols-2 gap-4'>
            <legend className='mb-1.5 text-base font-semibold'>Time read</legend>
            <NumberField id='fl-min' label='Minutes' value={minutes} onChange={setMinutes} />
            <NumberField id='fl-sec' label='Seconds' value={seconds} onChange={setSeconds} max={59} />
          </fieldset>
        </div>
        <Result result={result} band={band} />
      </div>
      <Record result={result} />
    </FreeToolFrame>
  );
}

function Result({ result, band }) {
  return (
    <div aria-live='polite' className='flex flex-col justify-center rounded-2xl bg-paper p-6'>
      <p className='text-base font-semibold text-slate-600'>Words correct per minute</p>
      <p className='mt-1 font-head text-[4.5rem] font-bold leading-none tabular-nums'>{result ? result.wcpm : '–'}</p>
      <p className='mt-5 text-base font-semibold text-slate-600'>Accuracy</p>
      <p className='mt-1 font-head text-4xl font-bold tabular-nums'>{result ? `${result.accuracy}%` : '–'}</p>
      {band ? (
        <p className='mt-3 text-base leading-relaxed'><b>{band.name}.</b> {band.text}</p>
      ) : (
        <p className='mt-3 text-base leading-relaxed text-slate-600'>Enter the words read and the time to see the score.</p>
      )}
    </div>
  );
}

// Counts up; with "Stop at 1 minute" on, it stops itself at 60 seconds with a short tone.
function Stopwatch({ onStop }) {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [oneMinute, setOneMinute] = useState(true);
  const started = useRef(0);

  useEffect(() => {
    if (!running) return undefined;
    const tick = setInterval(() => {
      const now = Math.floor((Date.now() - started.current) / 1000);
      if (oneMinute && now >= 60) {
        setElapsed(60);
        setRunning(false);
        onStop(60);
        beep();
      } else setElapsed(now);
    }, 200);
    return () => clearInterval(tick);
  }, [running, oneMinute, onStop]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      onStop(elapsed);
    } else {
      started.current = Date.now() - elapsed * 1000;
      setRunning(true);
    }
  };
  const reset = () => {
    setRunning(false);
    setElapsed(0);
  };
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;

  return (
    <div className='flex flex-wrap items-center gap-3 rounded-2xl border border-paper-edge p-4'>
      <span className='min-w-[4.5ch] font-head text-4xl font-bold tabular-nums' aria-label={`Timer ${clock}`}>{clock}</span>
      <button type='button' onClick={toggle} className={buttonClass(running ? 'neutral' : 'primary')}>
        {running ? <Pause className='h-5 w-5' aria-hidden='true' /> : <Play className='h-5 w-5' aria-hidden='true' />}
        {running ? 'Stop' : elapsed ? 'Keep going' : 'Start timer'}
      </button>
      <button type='button' onClick={reset} className={buttonClass('neutral')} disabled={!elapsed && !running}>
        <RotateCcw className='h-5 w-5' aria-hidden='true' /> Reset
      </button>
      <label className='flex min-h-11 items-center gap-2 text-base'>
        <input type='checkbox' checked={oneMinute} onChange={(e) => setOneMinute(e.target.checked)} className={`h-5 w-5 accent-violet-600 ${focusRing}`} />
        Stop at 1 minute
      </label>
    </div>
  );
}

function beep() {
  try {
    const audio = new (window.AudioContext || window.webkitAudioContext)();
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0.2, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.6);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.6);
  } catch {
    // No sound is fine: the timer still stops.
  }
}

// Readings saved in this browser (localStorage), newest last, to see progress over weeks.
function Record({ result }) {
  const [rows, setRows] = useState([]);
  const [label, setLabel] = useState('');
  useEffect(() => {
    try {
      setRows(JSON.parse(localStorage.getItem(RECORD_KEY)) || []);
    } catch {
      setRows([]);
    }
  }, []);
  const save = (next) => {
    setRows(next);
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(next));
    } catch {
      // Private browsing: the record lasts until the page closes.
    }
  };
  const add = () => save([...rows, { date: new Date().toISOString().slice(0, 10), label: label.trim(), wcpm: result.wcpm, accuracy: result.accuracy }]);

  return (
    <div className='mt-8 border-t border-paper-edge pt-6'>
      <h2 className='font-head text-card font-semibold'>Keep a record</h2>
      <p className='mt-1 text-base text-slate-600'>Saved in this browser only. Nothing is sent anywhere.</p>
      <div className='mt-4 flex flex-wrap items-end gap-3'>
        <label className='flex min-w-[14rem] flex-1 flex-col gap-1.5 sm:max-w-sm'>
          <span className='text-base font-semibold'>Student or passage (optional)</span>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} className={`min-h-12 rounded-xl border border-slate-300 px-3 text-lg ${focusRing}`} />
        </label>
        <button type='button' onClick={add} disabled={!result} className={`${buttonClass('primary')} disabled:cursor-not-allowed disabled:opacity-50`}>
          <Plus className='h-5 w-5' aria-hidden='true' /> Add this reading
        </button>
      </div>
      {rows.length > 0 && (
        <div className='mt-5'>
          <div className='overflow-x-auto'>
            <table className='w-full min-w-[28rem] text-left text-base'>
              <thead className='text-sm text-slate-600'>
                <tr><th className='py-2 pr-4 font-semibold'>Date</th><th className='py-2 pr-4 font-semibold'>Student or passage</th><th className='py-2 pr-4 font-semibold'>WCPM</th><th className='py-2 pr-4 font-semibold'>Accuracy</th><th className='py-2'><span className='sr-only'>Remove</span></th></tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={`${row.date}-${i}`} className='border-t border-paper-edge'>
                    <td className='py-2 pr-4 tabular-nums'>{row.date}</td>
                    <td className='py-2 pr-4'>{row.label || '–'}</td>
                    <td className='py-2 pr-4 font-semibold tabular-nums'>{row.wcpm}</td>
                    <td className='py-2 pr-4 tabular-nums'>{row.accuracy}%</td>
                    <td className='py-2 text-right'>
                      <button type='button' onClick={() => save(rows.filter((_, j) => j !== i))} className={`rounded-lg p-2 text-slate-500 hover:text-ink ${focusRing}`} aria-label={`Remove the reading from ${row.date}`}>
                        <Trash2 className='h-4 w-4' aria-hidden='true' />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className='mt-4 flex flex-wrap gap-3'>
            <button type='button' onClick={() => printRecord(rows)} className={buttonClass('neutral')}><Printer className='h-5 w-5' aria-hidden='true' /> Print the record</button>
            <button type='button' onClick={() => window.confirm('Clear every saved reading?') && save([])} className={buttonClass('neutral')}><Trash2 className='h-5 w-5' aria-hidden='true' /> Clear</button>
          </div>
        </div>
      )}
    </div>
  );
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function printRecord(rows) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(`<!doctype html><title>Reading fluency record</title><style>body{font-family:system-ui,sans-serif;margin:40px;color:#0f172a}h1{font-size:24px}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:8px;border-bottom:1px solid #cbd5e1}footer{margin-top:24px;font-size:12px;color:#64748b}</style>
<h1>Reading fluency record</h1><table><tr><th>Date</th><th>Student or passage</th><th>WCPM</th><th>Accuracy</th></tr>${rows.map((r) => `<tr><td>${escapeHtml(r.date)}</td><td>${escapeHtml(r.label || '')}</td><td>${r.wcpm}</td><td>${r.accuracy}%</td></tr>`).join('')}</table>
<footer>Free reading fluency calculator at myprivateteacher.com</footer><script>print()</script>`);
  win.document.close();
}

function HowTo() {
  return (
    <>
      <H2>How to do a one-minute reading check</H2>
      <Steps
        className='mt-5'
        steps={[
          { title: 'Pick a passage', text: "Choose a passage the student hasn't practiced, at or near their level. Keep a copy for yourself to mark." },
          { title: 'Time one minute', text: 'Say "Begin" and start the timer. Mark each error on your copy. When the timer stops, mark the last word reached.' },
          { title: 'Count and enter', text: 'Count every word up to the last one reached, and the errors. Enter both here to get WCPM and accuracy.' },
        ]}
      />
      <H2>What counts as an error</H2>
      <P>Most reading checks count these as errors:</P>
      <Ticks className='mt-3 text-lg' items={['A word read as a different word', 'A word skipped', 'A word you had to say after the student paused for about three seconds']} />
      <P>And these as correct: a word the student fixed on their own, a repeated word, and a word said with a different accent or dialect.</P>
      <H2>How to read the score</H2>
      <P><b>WCPM</b> is the number of words read correctly in one minute. It shows how quickly and accurately a student reads, and it is most useful when you check it the same way every few weeks and watch it grow.</P>
      <P><b>Accuracy</b> is the share of words read correctly. A common rule of thumb for how hard a passage is:</P>
      <ul className='mt-3 flex flex-col gap-1 text-lg'>
        {ACCURACY_BANDS.map((b, i) => (
          <li key={b.name}><b>{i === 0 ? `${b.min}% or more` : i === 1 ? `${b.min}% to ${ACCURACY_BANDS[0].min - 1}%` : `Below ${ACCURACY_BANDS[1].min}%`}:</b> {b.name.toLowerCase()}. {b.text}</li>
        ))}
      </ul>
      <P>
        To compare a score with what is typical for a grade and time of year, see the published oral reading fluency norms by Hasbrouck and Tindal, shared by Reading Rockets:{' '}
        <a href={NORMS} className={textLink} target='_blank' rel='noopener noreferrer'>fluency norms chart</a>.
      </P>
    </>
  );
}
