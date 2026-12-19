import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { popSounds } from '../../../shared/popSounds.js';
import { photoFor, smallPhotoFor, smallPhotoSrcSet } from '../../articulation/ArticulationCard.jsx';
import { phonemeDiagramUrl } from '../../articulation/phonemeDiagrams.js';
import { phonemeArticulationById } from '../../data/phonemeArticulation.js';
import { useCueAudio } from '../../landing/useCueAudio.js';

// Mouth pictures: pick a sound to see the front photo, the side view and what the lips and
// tongue do, and hear the recorded sound. Grouped the way tutors compare them: pairs that
// share a mouth shape sit together.
export const GROUPS = [
  { name: 'Lips', ids: ['p', 'b', 'm', 'w'] },
  { name: 'Teeth and lips', ids: ['f', 'v', 'th-unvoiced', 'th-voiced'] },
  { name: 'Tongue', ids: ['t', 'd', 's', 'z', 'l', 'sh', 'ch', 'r', 'k', 'g'] },
  { name: 'Vowels', ids: ['ee', 'short-i', 'short-e', 'short-a', 'short-o', 'short-u', 'long-o'] },
];
const label = (card) => (card.category === 'vowel' ? card.title.replace(/ sound$/, '') : `/${card.displaySound || card.id}/`);

export default function MouthDemo() {
  const { play, muted, toggleMute } = useCueAudio();
  const [id, setId] = useState('f');
  const card = phonemeArticulationById(id);
  const choose = (next) => {
    setId(next);
    play(popSounds[next]);
  };

  return (
    <section className='wb-board site-demo' aria-label='Try it: mouth pictures'>
      <div className='wb-bar'>
        <button type='button' className='wb-hear' onClick={() => play(popSounds[id])}>
          <Volume2 size={18} aria-hidden='true' /> Hear {label(card)} <span className='sr-only'>as in {card.keyword}</span>
        </button>
        <button type='button' className='wb-icon' onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Sound off' : 'Sound on'}>
          {muted ? <VolumeX size={20} aria-hidden='true' /> : <Volume2 size={20} aria-hidden='true' />}
        </button>
      </div>
      <div className='grid gap-6 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'>
        <div className='flex flex-col gap-4'>
          {GROUPS.map((group) => (
            <div key={group.name} role='group' aria-label={group.name}>
              <p className='text-sm font-semibold text-slate-600'>{group.name}</p>
              <div className='mt-2 flex flex-wrap gap-2'>
                {group.ids.map((sound) => {
                  const each = phonemeArticulationById(sound);
                  return (
                    <button key={sound} type='button' onClick={() => choose(sound)} aria-pressed={sound === id} className={`site-chip ${sound === id ? 'is-on' : ''}`} aria-label={`${each.title}, as in ${each.keyword}`}>
                      {label(each)} <span className='site-chip-note'>{each.keyword}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className='order-first min-w-0 md:order-none' aria-live='polite'>
          <div className='grid grid-cols-2 gap-3'>
            <figure className='site-mouth'>
              <img src={smallPhotoFor(card.photoKey) || photoFor(card.photoKey)} srcSet={smallPhotoSrcSet(card.photoKey)} sizes='(min-width: 768px) 300px, 45vw' alt={`Mouth from the front for the ${card.title.toLowerCase()}`} width='400' height='400' />
              <figcaption>Front</figcaption>
            </figure>
            <figure className='site-mouth'>
              <img src={phonemeDiagramUrl(card)} alt={`Side view of the mouth for the ${card.title.toLowerCase()}`} width='400' height='400' />
              <figcaption>Side</figcaption>
            </figure>
          </div>
          <h3 className='mt-4 font-head text-xl font-semibold'>{card.title}, as in <span className='text-violet-700'>{card.keyword}</span></h3>
          <p className='mt-1 text-base leading-relaxed text-slate-700'>{card.instruction}</p>
          {card.category === 'consonant' && (
            <p className='mt-2 text-sm text-slate-600'>{card.voiced ? 'Voice on: your throat buzzes.' : 'Voice off: just air, no buzz.'}</p>
          )}
        </div>
      </div>
    </section>
  );
}
