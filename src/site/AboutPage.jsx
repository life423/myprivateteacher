import { Mail } from 'lucide-react';
import { Link } from '../router.jsx';
import { LEGAL } from '../legal/facts.js';
import LetterTile from '../landing/LetterTile.jsx';
import { buttonClass } from '../landing/ui.js';
import { Band, Callout, SectionHeading, card } from '../landing/blocks.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';
import Photo from '../landing/Photo.jsx';
import { BUILDER, FOUNDER } from './founders.js';

// Who made the site and why: the founders, the problem, what we built, what we believe, and how
// to reach us. The founders band takes its colors from the portrait (navy blazer, walnut shelves,
// warm lamp light) so the photo and the page read as one piece.
const link = 'font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700';

const BELIEFS = [
  { tile: 'a', kind: 'vowel', text: 'Reading is taught one sound at a time, in a clear order, with lots of practice.' },
  { tile: 'sh', kind: 'team', text: 'Students should spend the lesson reading, not logging in. They join with a code.' },
  { tile: 'p', kind: 'consonant', text: 'Therapists should keep the program they are trained in, and the worksheets and materials they already trust.' },
  { tile: 'ee', kind: 'team', text: 'Practice should be free for students, at home as well as in lessons.' },
];

export default function AboutPage() {
  return (
    <SitePage current='about'>
      <PageTop
        label='About'
        title='Why we built My Private Teacher'
        intro='Reading tutors teach with their hands. They lay out letter tiles, push counters into sound boxes, point at a mouth shape and watch a student write on lined paper. Most video calls and general whiteboards were not made for any of that, so a dyslexia therapist and her son built one that was.'
      />


      <section aria-labelledby='founders' className='bg-[#f8f3ed] py-section'>
        <div className='mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16'>
          <figure className='relative mx-auto w-full max-w-sm md:max-w-none'>
            {/* An amber vowel-tile block behind the portrait, offset like a tile's deeper edge, ties the photo to the site's sound colors. */}
            <div aria-hidden='true' className='absolute inset-0 translate-x-3 translate-y-3 rounded-[28px] border-2 border-b-[6px] border-tile-vowel-edge bg-tile-vowel sm:translate-x-4 sm:translate-y-4' />
            <div className='relative overflow-hidden rounded-[28px] border border-[#e4d7c9] bg-[#ddd1c4] shadow-[0_28px_56px_-30px_rgba(80,50,30,0.55)]'>
              <Photo {...FOUNDER.photo} widths={[480, 800, 1200]} sizes='(min-width: 1152px) 420px, (min-width: 768px) 40vw, (min-width: 400px) 384px, 100vw'
                alt={`${FOUNDER.name} in a navy blazer in front of a bookshelf`} className='block aspect-[4/5] h-auto w-full object-cover' />
            </div>
          </figure>
          <div className='min-w-0'>
            <p className='text-sm font-semibold text-[#7a5a44]'>Who we are</p>
            <h2 id='founders' className='writing-lines mt-3 font-head text-title font-bold text-[#181e2c]'>Designed by a dyslexia therapist. Built for dyslexia professionals.</h2>
            <div className='mt-8 border-l-4 border-[#b69680] pl-5'>
              <p className='font-head text-card font-semibold text-[#181e2c]'>{FOUNDER.name}<span className='font-normal text-[#685345]'>, {FOUNDER.degree}</span></p>
              {/* Credentials as quiet letter tiles: white like a consonant tile, a thin amber edge, initials in navy. */}
              <ul className='mt-4 grid gap-3 min-[480px]:grid-cols-2'>
                {FOUNDER.credentials.map(({ short, long }) => (
                  <li key={short} className='flex items-center gap-3'>
                    <span aria-hidden='true' className='flex h-10 w-[3.75rem] shrink-0 items-center justify-center rounded-lg border border-b-[3px] border-[#e4d7c9] border-b-tile-vowel-edge bg-white px-2 font-head text-sm font-semibold tracking-wide text-[#181e2c]'>{short}</span>
                    <span className='text-base leading-snug text-slate-800'><span className='sr-only'>{short}: </span>{long}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className='mt-6 text-lg leading-relaxed text-slate-800'>
              {FOUNDER.firstName} has spent 25 years teaching students with dyslexia. She knows what a therapist needs in a lesson and what eats up the hours around it, so she leads what goes into My Private Teacher: the teaching tools, the materials, the lesson routines and the progress reports.
            </p>
            <p className='mt-4 text-lg leading-relaxed text-slate-700'>
              Her son {BUILDER.name} builds it. {FOUNDER.firstName} teaches with it, tells him what gets in the way, and he changes it, often the same day.
            </p>
            <p className='mt-6 font-head text-xl font-semibold text-[#181e2c]'>Your expertise. Your curriculum. Your practice. One platform.</p>
          </div>
        </div>
      </section>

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
      <Band className='!pt-0'>
        <p className='max-w-3xl text-base leading-relaxed text-slate-600'>
          My Private Teacher is designed with the principles of the Academic Language Therapy Association (ALTA), the International Dyslexia Association (IDA) and the Texas Dyslexia Handbook in mind. It is not endorsed by these organizations, and it is not a diagnostic tool. Therapists keep their own program, records and professional judgment.
        </p>
      </Band>
      <StartBand />
    </SitePage>
  );
}
