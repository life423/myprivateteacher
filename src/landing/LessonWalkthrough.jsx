import Photo from './Photo.jsx';
import { sectionLabel } from './ui.js';

const STEPS = [
  { title: 'Prepare your materials', text: 'Choose picture cards and letter tools, or bring a worksheet you already use.', photo: 'walkthrough-prepare', alt: 'My Private Teacher picture library showing complete articulation cards with Add face and View controls' },
  { title: 'Share the lesson code', text: 'Send your student the 4-digit code. They join your lesson without an account.', photo: 'walkthrough-share', alt: 'The lesson header with a 4-digit room code and the Copy lesson link control' },
  { title: 'Teach together', text: 'Talk through the task while you and your student move letters and pictures on the shared board.', photo: 'walkthrough-teach', alt: 'The shared whiteboard with c, a, and t arranged in sound boxes alongside a mouth picture' },
];

export default function LessonWalkthrough() {
  return (
    <section id='features' aria-labelledby='walkthrough-title' data-landing-chapter className='scroll-mt-20 bg-white py-section'>
      <div id='how-it-works' className='mx-auto max-w-6xl scroll-mt-24 px-4 sm:px-6'>
        <div className='max-w-2xl'>
          <p className={sectionLabel}>How a lesson works</p>
          <h2 id='walkthrough-title' className='mt-3 font-head text-title font-bold'>See how a lesson comes together</h2>
          <p className='mt-4 text-lg leading-relaxed text-slate-600'>Bring your teaching approach. Keep your tools and materials in one place.</p>
        </div>
        <ol className='mt-12 grid gap-12 md:grid-cols-3 md:gap-6'>
          {STEPS.map(({ title, text, photo, alt }, index) => <li key={photo} className='min-w-0'>
            <div className='overflow-hidden rounded-[20px] border border-slate-200 bg-white p-2'>
              <Photo name={photo} width={900} height={640} alt={alt} className='block aspect-[45/32] w-full rounded-[14px] object-cover' />
            </div>
            <div className='mt-6 flex items-start gap-3'>
              <span className='mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mark text-sm font-bold text-mark-ink' aria-hidden='true'>{index + 1}</span>
              <div><h3 className='font-head text-xl font-semibold leading-snug'>{title}</h3><p className='mt-2 text-base leading-relaxed text-slate-600'>{text}</p></div>
            </div>
          </li>)}
        </ol>
      </div>
    </section>
  );
}
