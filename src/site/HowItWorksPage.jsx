import { ArrowRight, FileText, Gamepad2, Laptop, Smartphone, Tablet } from 'lucide-react';
import { Link } from '../router.jsx';
import LetterTile from '../landing/LetterTile.jsx';
import { sectionLabel } from '../landing/ui.js';
import { Band, Callout, SectionHeading, card } from '../landing/blocks.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';
import { TOOLS } from './tools.js';

// A whole lesson, start to finish: a timeline of four steps, each beside a small picture of that
// moment drawn with the real tiles, then the devices, the price and the tools to try first.
const STEPS = [
  {
    title: 'Plan the lesson',
    text: 'Pick the words, picture cards and sound boxes for today. Bring a PDF worksheet you already use and lift out just the parts you need.',
    Art: PlanArt,
  },
  {
    title: 'Share a four-digit code',
    text: 'Start the lesson and you get a code. Your student goes to myprivateteacher.com and types it, or opens the link you send. No account and nothing to download.',
    Art: CodeArt,
  },
  {
    title: 'Teach on one board',
    text: 'You both see the same board, with video beside it. When your student moves a letter tile, writes on the lines or fills a sound box, you see it straight away.',
    Art: BoardArt,
  },
  {
    title: 'Finish with a game',
    text: 'Play Word Ladder, Sound Bingo, Phoneme Pop or Alphabet Bridge on the same board. Your student can play them again at home, free.',
    Art: GameArt,
  },
];

const DEVICES = [
  { Icon: Laptop, name: 'Laptop or desktop', text: 'Chrome, Edge, Safari or Firefox.' },
  { Icon: Tablet, name: 'iPad or tablet', text: 'Write with a finger or a stylus.' },
  { Icon: Smartphone, name: 'Phone', text: 'Good for a student joining from home.' },
];

const artFrame = `hiw-art ${card} flex flex-col items-center justify-center gap-4 p-6 sm:p-8`;

function PlanArt() {
  return (
    <div className={artFrame} aria-hidden='true'>
      <p className='self-start text-sm font-semibold text-slate-600'>Today: digraph sh</p>
      <div className='flex gap-2 text-4xl sm:text-5xl'>
        <LetterTile kind='team'>sh</LetterTile><LetterTile kind='vowel'>i</LetterTile><LetterTile>p</LetterTile>
      </div>
      <div className='flex flex-wrap justify-center gap-2 text-sm font-semibold text-slate-700'>
        <span className='hiw-chip'><FileText className='h-4 w-4 text-rose-600' /> Worksheet.pdf</span>
        <span className='hiw-chip'>3 sound boxes</span>
      </div>
    </div>
  );
}

function CodeArt() {
  return (
    <div className={artFrame} aria-hidden='true'>
      <p className='text-sm font-semibold text-slate-600'>Your lesson code</p>
      <div className='flex gap-2 text-4xl sm:text-5xl'>
        {['4', '8', '2', '1'].map((digit) => <LetterTile key={digit}>{digit}</LetterTile>)}
      </div>
      <p className='hiw-chip'><span className='h-2.5 w-2.5 rounded-full bg-good' /> Maya joined from her iPad</p>
    </div>
  );
}

function BoardArt() {
  return (
    <div className={`${artFrame} relative`} aria-hidden='true'>
      <div className='site-art-lines flex h-36 w-full max-w-sm items-end justify-center gap-2 rounded-2xl pb-3 text-4xl'>
        <LetterTile>s</LetterTile><LetterTile kind='team'>ee</LetterTile><LetterTile>d</LetterTile>
      </div>
      <div className='flex gap-3'>
        <span className='hiw-cam bg-[linear-gradient(135deg,#bfdbfe,#6366f1)]'>Tutor</span>
        <span className='hiw-cam bg-[linear-gradient(135deg,#fde68a,#f59e0b)]'>Student</span>
      </div>
    </div>
  );
}

function GameArt() {
  return (
    <div className={artFrame} aria-hidden='true'>
      <p className='flex items-center gap-2 self-start text-sm font-semibold text-slate-600'><Gamepad2 className='h-4 w-4 text-violet-600' /> Word Ladder</p>
      {[['sh', 'i', 'p'], ['sh', 'o', 'p'], ['ch', 'o', 'p']].map((word, row) => (
        <div key={word.join('')} className={`flex gap-1.5 text-3xl ${row === 2 ? 'opacity-50' : ''}`}>
          {word.map((part, i) => <LetterTile key={i} kind={part.length > 1 ? 'team' : 'aeiou'.includes(part) ? 'vowel' : 'consonant'}>{part}</LetterTile>)}
        </div>
      ))}
    </div>
  );
}

export default function HowItWorksPage() {
  return (
    <SitePage current='how-it-works'>
      <PageTop
        label='How it works'
        title='How a lesson works'
        intro='My Private Teacher is a lesson space for reading and spelling. You and your student share one board, from any device, with video beside it. Here is a lesson from start to finish.'
      />

      <Band aria-label='The four steps of a lesson'>
        <ol className='flex flex-col gap-14 lg:gap-20'>
          {STEPS.map(({ title, text, Art }, index) => (
            <li key={title} className='hiw-step grid items-center gap-6 lg:grid-cols-2 lg:gap-16'>
              <div className={`flex gap-5 ${index % 2 ? 'lg:order-2' : ''}`}>
                <LetterTile kind={index === 0 ? 'vowel' : 'consonant'} className='hiw-marker shrink-0 self-start text-3xl' aria-hidden='true'>{index + 1}</LetterTile>
                <div className='min-w-0'>
                  <p className={sectionLabel}>Step {index + 1}</p>
                  <h2 className='mt-1 font-head text-title font-bold'>{title}</h2>
                  <p className='mt-3 text-lg leading-relaxed text-slate-700 sm:text-xl'>{text}</p>
                </div>
              </div>
              <div><Art /></div>
            </li>
          ))}
        </ol>
      </Band>

      <Band tone='tint' aria-labelledby='devices'>
          <SectionHeading id='devices' label='Works everywhere' title='Any device to any device' lede='It runs in the web browser, so you can teach from a laptop while your student joins from an iPad or a phone.' />
          <ul className='mt-10 grid gap-4 sm:grid-cols-3 lg:gap-6'>
            {DEVICES.map(({ Icon, name, text }) => (
              <li key={name} className={`${card} p-6`}>
                <span className='flex h-12 w-12 items-center justify-center rounded-2xl bg-tile-team text-blue-800'><Icon className='h-6 w-6' aria-hidden='true' /></span>
                <h3 className='mt-4 font-head text-card font-semibold'>{name}</h3>
                <p className='mt-1 text-base leading-relaxed text-slate-600'>{text}</p>
              </li>
            ))}
          </ul>
      </Band>

      <Band aria-labelledby='cost'>
          <Callout className='flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10 sm:p-10'>
            <LetterTile kind='vowel' className='shrink-0 self-start text-5xl sm:self-center'>Free</LetterTile>
            <div className='min-w-0'>
              <h2 id='cost' className='font-head text-title font-bold'>What it costs</h2>
              <p className='mt-3 text-lg leading-relaxed text-slate-800 sm:text-xl'>Nothing during early access, for tutors and students. Tutors sign in with Google. Students join with a code.</p>
            </div>
          </Callout>

          <SectionHeading className='mt-section' label='Free demos' title='Try the tools first' lede='Every tool has a free demo, with no sign-up.' />
          <ul className='mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {TOOLS.map((tool) => (
              <li key={tool.id} className='flex'>
                <Link to={tool.path} className={`site-card group flex w-full flex-col ${card} p-4`}>
                  <ToolArt id={tool.id} small />
                  <span className='mt-4 font-head text-lg font-semibold'>{tool.name}</span>
                  <span className='mt-auto flex items-center gap-1 pt-2 text-base font-semibold text-violet-700'>
                    Try it free <ArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' aria-hidden='true' />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className='mt-8 text-base text-slate-700'>
            Want practice for home?{' '}
            <Link to='/games' className='font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700'>Play the free reading games</Link>
          </p>
      </Band>
      <StartBand />
    </SitePage>
  );
}
