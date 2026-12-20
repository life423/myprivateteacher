import { useEffect, useRef, useState } from 'react';
import { ArrowRight, KeyRound } from 'lucide-react';
import { Link } from '../router.jsx';
import { useAccount } from '../account/account.js';
import { DESK } from '../account/TeacherNav.jsx';
import { focusRing, textLink } from './ui.js';

// The last section of every public page. The page opens on the lesson desk with the visitor
// building "ship"; it closes on the same desk, where "teach" drops into its sound boxes as the
// section comes into view. One big button for tutors, one quiet link for students.
const WORD = [
  { text: 't', kind: 'consonant' },
  { text: 'ea', kind: 'team' },
  { text: 'ch', kind: 'team' },
];
const TILE = {
  consonant: 'border-tile-consonant-edge bg-white',
  team: 'border-tile-team-edge bg-tile-team',
};

export default function ClosingCta({ id = 'start', title = 'Your next lesson starts here.', text = 'One shared board for letter tiles, sound boxes, video and reading games.' }) {
  const { tutor } = useAccount();
  const boxes = useRef(null);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const element = boxes.current;
    if (!element || !('IntersectionObserver' in window)) return setLanded(true);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setLanded(true); observer.disconnect(); }
    }, { threshold: 0.6 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section id={id} aria-labelledby={`${id}-title`} data-landing-chapter className='desk-dots scroll-mt-20 bg-paper py-section'>
      <div className='mx-auto flex max-w-6xl flex-col items-center px-4 text-center sm:px-6'>
        <div ref={boxes} className={`close-word ${landed ? 'is-landed' : ''}`} aria-hidden='true'>
          {WORD.map(({ text: part, kind }) => (
            <span key={part} className='wb-box'>
              <span className={`wb-tile wb-placed close-tile ${TILE[kind]}`}>{part}</span>
            </span>
          ))}
        </div>
        <h2 id={`${id}-title`} className='mt-10 font-head text-display font-bold sm:mt-12'>{title}</h2>
        <p className='mt-4 max-w-xl text-lg leading-relaxed text-slate-600 sm:text-xl'>{text}</p>
        <Link to={tutor ? DESK.to : '/whiteboard/teach'} className={`tile-go mt-10 ${focusRing}`}>
          {tutor ? `Go to ${DESK.label.toLowerCase()}` : 'Start teaching free'} <ArrowRight className='tile-arrow h-6 w-6 shrink-0' aria-hidden='true' />
        </Link>
        <p className='mt-4 text-sm text-slate-600'>Free during early access · Students join with a code</p>
        <Link to='/whiteboard' className={`${textLink} mt-2 inline-flex min-h-11 items-center gap-1.5 decoration-tile-vowel-edge decoration-2`}>
          <KeyRound className='h-4 w-4 text-tile-vowel-edge' aria-hidden='true' /> Got a lesson code? Join a lesson
        </Link>
      </div>
    </section>
  );
}
