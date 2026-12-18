import { useState } from 'react';
import { Check, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ladderCues } from '../../../shared/ladderCues.js';
import { popSounds } from '../../../shared/popSounds.js';
import { TILE_COLORS } from '../../../shared/tileColors.js';
import { useCueAudio } from '../../landing/useCueAudio.js';

// Sound boxes (Elkonin boxes): hear a word, push one counter into a box for each sound, then
// swap the counters for the letters. One box per sound, never per letter: ship is sh-i-p.
// Each sound plays its recorded clip as its counter lands.
export const WORDS = [
  { word: 'ship', parts: [['sh', 'sh'], ['i', 'short-i', 'vowel'], ['p', 'p']] },
  { word: 'cat', parts: [['c', 'k'], ['a', 'short-a', 'vowel'], ['t', 't']] },
  { word: 'boat', parts: [['b', 'b'], ['oa', 'long-o', 'team'], ['t', 't']] },
  { word: 'flip', parts: [['f', 'f'], ['l', 'l'], ['i', 'short-i', 'vowel'], ['p', 'p']] },
  { word: 'thin', parts: [['th', 'th-unvoiced'], ['i', 'short-i', 'vowel'], ['n', 'n']] },
];

export const nextStage = (filled, total, letters) => (letters ? 'letters' : filled >= total ? 'counted' : filled ? 'counting' : 'start');

export default function SoundBoxesDemo() {
  const { play, muted, toggleMute } = useCueAudio();
  const [index, setIndex] = useState(0);
  const [filled, setFilled] = useState(0);
  const [letters, setLetters] = useState(false);
  const { word, parts } = WORDS[index];
  const stage = nextStage(filled, parts.length, letters);

  const choose = (next) => {
    setIndex(next); setFilled(0); setLetters(false);
    play(ladderCues[WORDS[next].word]);
  };
  const push = () => {
    if (filled >= parts.length) return;
    play(popSounds[parts[filled][1]]);
    setFilled(filled + 1);
  };
  const reveal = () => {
    setLetters(true);
    play(ladderCues[word]);
  };
  const reset = () => { setFilled(0); setLetters(false); };

  const message = {
    start: 'Hear the word, then push a counter for each sound you say.',
    counting: 'Keep going. Push a counter for the next sound.',
    counted: <><Check className='h-5 w-5' strokeWidth={3} aria-hidden='true' /> {parts.length} sounds in {word}. Now show the letters.</>,
    letters: `${word}: ${parts.map(([spelling]) => spelling).join(' · ')}. ${parts.some(([spelling]) => spelling.length > 1) ? 'Two letters, one sound, one box.' : 'One letter for each sound.'}`,
  }[stage];

  return (
    <section className={`wb-board site-demo ${stage === 'counted' || stage === 'letters' ? 'is-built' : ''}`} aria-label='Try it: sound boxes'>
      <div className='wb-bar'>
        <button type='button' className='wb-hear' onClick={() => play(ladderCues[word])}>
          <Volume2 size={18} aria-hidden='true' /> Hear {word}
        </button>
        <div className='flex items-center gap-1'>
          <button type='button' className='wb-icon' onClick={reset} aria-label='Start this word again' title='Start again'><RotateCcw size={20} aria-hidden='true' /></button>
          <button type='button' className='wb-icon' onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'}>
            {muted ? <VolumeX size={20} aria-hidden='true' /> : <Volume2 size={20} aria-hidden='true' />}
          </button>
        </div>
      </div>
      <div className='wb-body'>
        <div role='group' aria-label='Pick a word' className='flex flex-wrap justify-center gap-2'>
          {WORDS.map((item, n) => (
            <button key={item.word} type='button' onClick={() => choose(n)} aria-pressed={n === index} className={`site-chip ${n === index ? 'is-on' : ''}`}>{item.word}</button>
          ))}
        </div>
        <div className='wb-boxes mt-7' role='list' aria-label={`${parts.length} sound boxes`}>
          {parts.map(([spelling, , kind = 'consonant'], n) => {
            const full = n < filled;
            const colors = TILE_COLORS[kind];
            return (
              <span key={`${word}-${n}`} role='listitem' className='wb-box site-sbox' aria-label={full ? (letters ? `Box ${n + 1}: ${spelling}` : `Box ${n + 1}: counter`) : `Box ${n + 1}: empty`}>
                {full && (letters
                  ? <span className='wb-tile wb-placed' style={{ background: colors.fill, borderColor: colors.edge }}>{spelling}</span>
                  : <span className='site-counter' />)}
              </span>
            );
          })}
        </div>
        <div className='mt-6 flex min-h-12 flex-wrap items-center justify-center gap-3'>
          {stage === 'counted' ? (
            <button type='button' onClick={reveal} className='site-push'>Show the letters</button>
          ) : stage === 'letters' ? (
            <button type='button' onClick={() => choose((index + 1) % WORDS.length)} className='site-push'>Next word</button>
          ) : (
            <button type='button' onClick={push} className='site-push'>
              <span className='site-counter is-small' aria-hidden='true' /> Push a counter
            </button>
          )}
        </div>
        <p className={`wb-message ${stage === 'counted' || stage === 'letters' ? 'is-built' : ''}`} role='status'>{message}</p>
      </div>
    </section>
  );
}
