import { Mail } from 'lucide-react';
import { Link } from '../router.jsx';
import { LEGAL } from '../legal/facts.js';
import LetterTile from '../landing/LetterTile.jsx';
import { buttonClass } from '../landing/ui.js';
import { Band, Callout, SectionHeading, card } from '../landing/blocks.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';
import Photo from '../landing/Photo.jsx';
import { FOUNDER } from './founders.js';

// Why the site exists: the problem, who designed it, what we built, what we believe, and how to
// reach us. The founder band takes its colors from the portrait (navy blazer, walnut shelves,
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
        intro='Reading tutors teach with their hands. They lay out letter tiles, push counters into sound boxes, point at a mouth shape and watch a student write on lined paper. Most video calls and general whiteboards were not made for any of that.'
      />



      <section aria-labelledby='founders' className='bg-[#f8f3ed] py-section'>
        <div className='mx-auto grid max-w-6xl items-start gap-10 px-4 sm:px-6 md:grid-cols-2 lg:gap-16'>
          <figure className='relative mx-auto w-full max-w-sm md:sticky md:top-28 md:max-w-none'>
            {/* An amber vowel-tile block behind the portrait, offset like a tile's deeper edge, ties the photo to the site's sound colors. */}
            <div aria-hidden='true' className='absolute inset-0 translate-x-3 translate-y-3 rounded-[28px] border-2 border-b-[6px] border-tile-vowel-edge bg-tile-vowel sm:translate-x-4 sm:translate-y-4' />
            <div className='relative overflow-hidden rounded-[28px] border border-[#e4d7c9] bg-[#ddd1c4] shadow-[0_28px_56px_-30px_rgba(80,50,30,0.55)]'>
              <Photo {...FOUNDER.photo} first widths={[480, 800, 1200, 1600]} sizes='(min-width: 1152px) 540px, (min-width: 768px) 45vw, (min-width: 400px) 384px, 100vw'
                alt={`${FOUNDER.name} in a navy blazer in front of a bookshelf`} className='block aspect-[4/5] h-auto w-full object-cover' />
            </div>
          </figure>
          <div className='min-w-0 [overflow-wrap:anywhere]'>
            <p className='text-sm font-semibold text-[#7a5a44]'>Who designed it</p>
            <h2 id='founders' className='writing-lines mt-3 font-head text-title font-bold text-[#181e2c]'>Designed by a dyslexia therapist. Built for dyslexia professionals.</h2>
            <div className='mt-6 border-l-4 border-[#b69680] pl-5'>
              <p className='text-balance font-head text-card font-semibold text-[#181e2c]'>Meet {FOUNDER.name}<span className='font-normal text-[#685345]'>, {[FOUNDER.degree, ...FOUNDER.credentials.filter((c) => !/^\d/.test(c.short)).map((c) => c.short)].join(', ')}</span></p>
              <p className='mt-1 text-sm font-semibold text-[#7a5a44]'>{FOUNDER.role}</p>
              {/* Each credential written out in full on a quiet letter tile: white like a consonant tile, a thin amber edge, navy text. */}
              <ul className='mt-4 grid max-w-xl gap-2.5 min-[340px]:grid-cols-2'>
                {FOUNDER.credentials.map(({ short, long }) => (
                  <li key={short} className='flex items-center rounded-xl border border-b-[3px] border-[#e4d7c9] border-b-tile-vowel-edge bg-white px-3.5 py-2.5 font-head text-[0.9rem] sm:px-4 sm:text-[0.95rem] font-semibold leading-snug text-[#181e2c]'>{long}</li>
                ))}
              </ul>
            </div>
            <p className='mt-5 text-lg leading-relaxed text-slate-800'>
              {FOUNDER.firstName}’s passion for dyslexia therapy began when her son was diagnosed with dyslexia in second grade. That experience inspired a lifelong commitment to helping others with dyslexia.
            </p>
            <p className='mt-4 text-lg leading-relaxed text-slate-800'>
              With 25 years of experience in dyslexia therapy, {FOUNDER.firstName} is a Licensed Dyslexia Therapist, a Certified Academic Language Therapist, and a Qualified Instructor. She holds a master’s degree in Educational Administration and is a member of both ALTA and IDA. She has also received extensive training in research-based, multisensory dyslexia programs rooted in the Orton-Gillingham and Alphabetic Phonics traditions.
            </p>
            <p className='mt-4 text-lg leading-relaxed text-slate-800'>
              Her personal and professional experiences give her a unique understanding of the needs of students, parents, dyslexia therapists, therapists in training, and educational administrators.
            </p>
            <p className='mt-4 text-lg leading-relaxed text-slate-800'>
              {FOUNDER.firstName} is the {FOUNDER.role} of <strong className='font-semibold text-[#181e2c]'>My Private Teacher</strong>, a curriculum-independent platform designed to support dyslexia therapists in managing their instructional, professional, and business responsibilities.
            </p>
            <h3 id='training' className='mt-6 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-[#7a5a44] after:h-px after:flex-1 after:bg-[#e4d7c9]'>Structured literacy training</h3>
            {/* Three equal columns, and a multiple of three programs, so no chip is ever alone on a row. */}
            <ul aria-labelledby='training' className='mt-3 grid max-w-xl grid-cols-3 gap-2'>
              {FOUNDER.training.map((name) => (
                <li key={name} className='flex items-center justify-center rounded-lg border border-[#e4d7c9] bg-[#efe6dc] px-2 py-1.5 text-center text-xs font-medium leading-snug text-[#50321e] sm:text-sm'>{name}</li>
              ))}
            </ul>
            <p className='mt-6 text-balance font-head text-xl font-semibold text-[#181e2c]'>Your expertise. Your curriculum. Your practice. One platform.</p>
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
