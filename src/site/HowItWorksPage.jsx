import { Laptop, Smartphone, Tablet } from 'lucide-react';
import { Link } from '../router.jsx';
import { SitePage, StartBand } from './SitePage.jsx';

// A whole lesson, start to finish, in one plain column: big type, short sections, no decoration.
const STEPS = [
  {
    title: 'Plan the lesson',
    text: 'Pick the words, picture cards and sound boxes for today. Bring a PDF worksheet you already use and lift out just the parts you need.',
  },
  {
    title: 'Share a four-digit code',
    text: 'Start the lesson and you get a code. Your student goes to myprivateteacher.com and types it, or opens the link you send. They need no account and nothing to download.',
  },
  {
    title: 'Teach on one board',
    text: 'You both see the same board, with video beside it. When your student moves a letter tile, writes on the lines or fills a sound box, you see it straight away.',
  },
  {
    title: 'Finish with a game',
    text: 'Play Word Ladder, Sound Bingo, Phoneme Pop or Alphabet Bridge on the same board. Your student can play them again at home, free.',
  },
];

const DEVICES = [
  { Icon: Laptop, name: 'Laptop or desktop', text: 'Chrome, Edge, Safari or Firefox.' },
  { Icon: Tablet, name: 'iPad or tablet', text: 'Write with a finger or a stylus.' },
  { Icon: Smartphone, name: 'Phone', text: 'Good for a student joining from home.' },
];

const link = 'font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700';

export default function HowItWorksPage() {
  return (
    <SitePage current='how-it-works'>
      <article className='mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-20'>
        <h1 className='font-head text-display font-bold'>How a lesson works</h1>
        <p className='mt-6 text-xl leading-relaxed text-slate-700'>
          My Private Teacher is a lesson space for reading and spelling. You and your student share one board, from any device, with video beside it. Here is a lesson from start to finish.
        </p>

        <ol className='mt-14 flex flex-col gap-12'>
          {STEPS.map(({ title, text }, index) => (
            <li key={title}>
              <p className='text-base font-semibold text-slate-600'>Step {index + 1}</p>
              <h2 className='mt-1 font-head text-title font-bold'>{title}</h2>
              <p className='mt-3 text-xl leading-relaxed text-slate-700'>{text}</p>
            </li>
          ))}
        </ol>

        <h2 className='mt-20 font-head text-title font-bold'>Any device to any device</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>It runs in the web browser, so you teach from a laptop while your student joins from an iPad or a phone.</p>
        <ul className='mt-8 flex flex-col gap-5'>
          {DEVICES.map(({ Icon, name, text }) => (
            <li key={name} className='flex items-start gap-4'>
              <Icon className='mt-1 h-7 w-7 shrink-0 text-slate-700' aria-hidden='true' />
              <p className='text-xl leading-relaxed text-slate-700'><span className='font-semibold text-ink'>{name}.</span> {text}</p>
            </li>
          ))}
        </ul>

        <h2 className='mt-20 font-head text-title font-bold'>What it costs</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>
          Nothing during early access, for tutors and students. Tutors sign in with Google. Students join with a code.
        </p>

        <h2 className='mt-20 font-head text-title font-bold'>Try the tools first</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>
          Every tool has a free demo: <Link to='/sound-boxes' className={link}>sound boxes</Link>, <Link to='/letter-tiles' className={link}>letter tiles</Link>,{' '}
          <Link to='/mouth-pictures' className={link}>mouth pictures</Link> and the <Link to='/phonics-whiteboard' className={link}>phonics whiteboard</Link>. Or play the{' '}
          <Link to='/games' className={link}>reading games</Link>.
        </p>
      </article>
      <StartBand />
    </SitePage>
  );
}
