import { Link } from '../router.jsx';
import { LEGAL } from '../legal/facts.js';
import { SitePage, StartBand } from './SitePage.jsx';

// Why the site exists, in one plain column: big type, short sections, no decoration.
const link = 'font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700';

export default function AboutPage() {
  return (
    <SitePage current='about'>
      <article className='mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-20'>
        <h1 className='font-head text-display font-bold'>Why we built My Private Teacher</h1>
        <p className='mt-6 text-xl leading-relaxed text-slate-700'>
          Reading tutors teach with their hands. They lay out letter tiles, push counters into sound boxes, point at a mouth shape and watch a student write on lined paper. Most video calls and general whiteboards were not made for any of that.
        </p>

        <h2 className='mt-16 font-head text-title font-bold'>A lesson space for structured literacy</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>
          We built one board with the tools a reading lesson needs: letter tiles in sound colors, sound boxes, handwriting lines, mouth pictures and reading games, with video beside it. A tutor and a student share it from any device, so an online lesson can work the way a lesson at a table does.
        </p>

        <h2 className='mt-16 font-head text-title font-bold'>What we believe</h2>
        <ul className='mt-4 flex list-disc flex-col gap-3 pl-6 text-xl leading-relaxed text-slate-700 marker:text-slate-400'>
          <li>Reading is taught one sound at a time, in a clear order, with lots of practice.</li>
          <li>Students should spend the lesson on reading, not on logging in. They join with a code.</li>
          <li>Tutors should be able to use the worksheets and materials they already trust.</li>
          <li>Practice should be free for students, at home as well as in lessons.</li>
        </ul>

        <h2 className='mt-16 font-head text-title font-bold'>Built with tutors, in the open</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>
          The site is free during early access while we build it with the tutors who use it. We ship changes often and list the latest on the <Link to='/' className={link}>home page</Link>.
        </p>

        <h2 className='mt-16 font-head text-title font-bold'>Get in touch</h2>
        <p className='mt-3 text-xl leading-relaxed text-slate-700'>
          Questions, ideas or something that didn't work? Email <a href={`mailto:${LEGAL.email}`} className={link}>{LEGAL.email}</a>.
        </p>
      </article>
      <StartBand />
    </SitePage>
  );
}
