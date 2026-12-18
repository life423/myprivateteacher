import { Mail } from 'lucide-react';
import { Link } from '../router.jsx';
import { LEGAL } from '../legal/facts.js';
import LetterTile from '../landing/LetterTile.jsx';
import { buttonClass } from '../landing/ui.js';
import { Band, Callout, SectionHeading, card } from '../landing/blocks.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';

// Why the site exists: the problem, what we built, what we believe, and how to reach us.
const link = 'font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700';

const BELIEFS = [
  { tile: 'a', kind: 'vowel', text: 'Reading is taught one sound at a time, in a clear order, with lots of practice.' },
  { tile: 'sh', kind: 'team', text: 'Students should spend the lesson reading, not logging in. They join with a code.' },
  { tile: 'p', kind: 'consonant', text: 'Tutors should be able to use the worksheets and materials they already trust.' },
  { tile: 'ee', kind: 'team', text: 'Practice should be free for students, at home as well as in lessons.' },
];

export default function AboutPage() {
  return (
    <SitePage current='about'>
      <PageTop
        label='About'
        title='Why we built My Private Teacher'
        intro='Reading tutors teach with their hands. They lay out letter tiles, push counters into sound boxes, point at a mouth shape and watch a student write on lined paper. Most video calls and general whiteboards were not made for any of that.'
      />

      <Band aria-labelledby='what' inner='grid items-center gap-10 lg:grid-cols-2 lg:gap-16'>
          <SectionHeading id='what' label='What we built' title='A lesson space for structured literacy'
            lede='We built one board with the tools a reading lesson needs: letter tiles in sound colors, sound boxes, handwriting lines, mouth pictures and reading games, with video beside it. A tutor and a student share it from any device, so an online lesson can work the way a lesson at a table does.' />
          <div className='grid gap-3 min-[520px]:grid-cols-2 sm:gap-4'>
            {['letter-tiles', 'sound-boxes', 'mouth-pictures', 'phonics-whiteboard'].map((id) => (
              <div key={id} className={`${card} p-2 sm:p-3`}><ToolArt id={id} small /></div>
            ))}
          </div>
      </Band>

      <Band tone='tint' aria-labelledby='believe'>
          <SectionHeading id='believe' label='Our principles' title='What we believe' />
          <ul className='mt-10 grid gap-4 sm:grid-cols-2 lg:gap-6'>
            {BELIEFS.map(({ tile, kind, text }) => (
              <li key={tile} className={`flex items-start gap-5 ${card} p-6`}>
                <LetterTile kind={kind} className='shrink-0 text-3xl' aria-hidden='true'>{tile}</LetterTile>
                <p className='text-lg leading-relaxed text-slate-800'>{text}</p>
              </li>
            ))}
          </ul>
      </Band>

      <Band inner='grid gap-4 md:grid-cols-2 lg:gap-6'>
          <div className='rounded-3xl border border-paper-edge bg-paper p-6 sm:p-8'>
            <h2 className='font-head text-card font-semibold'>Built with tutors, in the open</h2>
            <p className='mt-3 text-lg leading-relaxed text-slate-700'>
              The site is free during early access while we build it with the tutors who use it. We ship changes often and list the latest on the <Link to='/' className={link}>home page</Link>.
            </p>
          </div>
          <Callout className='flex flex-col'>
            <h2 className='font-head text-card font-semibold'>Get in touch</h2>
            <p className='mt-3 text-lg leading-relaxed text-slate-800'>Questions, ideas or something that didn't work? We read every email.</p>
            <a href={`mailto:${LEGAL.email}`} className={`${buttonClass('neutral')} mt-6 self-start`}>
              <Mail className='h-5 w-5 shrink-0' aria-hidden='true' /> {LEGAL.email}
            </a>
          </Callout>
      </Band>
      <StartBand />
    </SitePage>
  );
}
