import { ArrowRight, Laptop, Smartphone, Tablet } from 'lucide-react';
import { Link } from '../router.jsx';
import { buttonClass, sectionLabel } from '../landing/ui.js';
import { PageTop, SitePage, StartBand, StartButton, Steps, Ticks } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';
import { TOOLS } from './tools.js';

// One tool's page: the free demo first, then how to use it, what it does in a live lesson,
// short answers, and the other tools. Every tool page shares this layout.
export default function ToolPage({ tool, children }) {
  const others = TOOLS.filter((other) => other.id !== tool.id);
  return (
    <SitePage current='tools'>
      <PageTop trail={[['Tools', '/tools'], [tool.name]]} label={tool.also} title={tool.heading} intro={tool.intro}>
        <div className='mt-8 sm:mt-10'>{children}</div>
        <p className='mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-slate-600'>
          <span className='flex items-center gap-1.5 text-slate-500' aria-hidden='true'><Laptop className='h-5 w-5' /><Tablet className='h-5 w-5' /><Smartphone className='h-5 w-5' /></span>
          Free, with no sign-up. Works on a laptop, iPad or phone.
        </p>
      </PageTop>

      <section aria-labelledby='how-title' className='bg-white py-section'>
        <div className='mx-auto max-w-6xl px-4 sm:px-6'>
          <p className={sectionLabel}>How to use them</p>
          <h2 id='how-title' className='mt-3 font-head text-title font-bold'>Three steps</h2>
          <Steps steps={tool.steps} className='mt-8' />
        </div>
      </section>

      <section aria-labelledby='lesson-title' className='bg-tint py-section'>
        <div className='mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16'>
          <div className='min-w-0'>
            <p className={sectionLabel}>With your student</p>
            <h2 id='lesson-title' className='mt-3 font-head text-title font-bold'>{tool.lesson.title}</h2>
            <p className='mt-4 max-w-xl text-lg leading-relaxed text-slate-600'>{tool.lesson.text}</p>
            <div className='mt-8 flex flex-col gap-3 sm:flex-row'>
              <StartButton />
              <Link to='/how-it-works' className={buttonClass('neutral')}>See how a lesson works</Link>
            </div>
          </div>
          <div className='min-w-0 rounded-[28px] border border-paper-edge bg-white p-6 sm:p-8'>
            <Ticks items={tool.lesson.points} className='text-base text-slate-700' />
          </div>
        </div>
      </section>

      <section aria-labelledby='faq-title' className='bg-white py-section'>
        <div className='mx-auto max-w-3xl px-4 sm:px-6'>
          <h2 id='faq-title' className='font-head text-title font-bold'>Questions tutors ask</h2>
          <div className='mt-6 divide-y divide-slate-200 border-y border-slate-200'>
            {tool.faq.map(({ q, a }) => (
              <details key={q} className='site-faq group'>
                <summary className='flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-head text-lg font-semibold'>
                  {q}
                  <span aria-hidden='true' className='text-2xl leading-none text-slate-400 transition-transform group-open:rotate-45'>+</span>
                </summary>
                <p className='pb-5 text-base leading-relaxed text-slate-600'>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby='more-title' className='desk-dots bg-paper py-section'>
        <div className='mx-auto max-w-6xl px-4 sm:px-6'>
          <h2 id='more-title' className='font-head text-title font-bold'>More free tools</h2>
          <ul className='mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {others.map((other) => (
              <li key={other.id} className='flex'>
                <Link to={other.path} className='site-card group flex w-full flex-col rounded-3xl border border-paper-edge bg-white p-5'>
                  <ToolArt id={other.id} small />
                  <span className='mt-4 font-head text-lg font-semibold'>{other.name}</span>
                  <span className='mt-1 text-base text-slate-600'>{other.line}</span>
                  <span className='mt-auto flex items-center gap-1 pt-4 font-semibold text-violet-700'>Try it <ArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' aria-hidden='true' /></span>
                </Link>
              </li>
            ))}
            <li className='flex'>
              <Link to='/games' className='site-card group flex w-full flex-col rounded-3xl border border-paper-edge bg-white p-5'>
                <ToolArt id='games' small />
                <span className='mt-4 font-head text-lg font-semibold'>Reading games</span>
                <span className='mt-1 text-base text-slate-600'>Word Ladder, Sound Bingo, Phoneme Pop and Alphabet Bridge.</span>
                <span className='mt-auto flex items-center gap-1 pt-4 font-semibold text-violet-700'>Play free <ArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' aria-hidden='true' /></span>
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <StartBand />
    </SitePage>
  );
}
