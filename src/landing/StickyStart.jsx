import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '../router.jsx';
import { buttonClass } from './ui.js';

// On phones, a "Start teaching free" bar at the bottom of the screen once the hero's own button
// has scrolled away. It hides again when the closing band, which has the same button, is in view.
export default function StickyStart({ to, label = 'Start teaching free', heroButton = '[data-hero-start]', closing = '#free' }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const seen = { hero: true, closing: false };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        // The hero button counts until it has scrolled above the screen; the closing band once it is reached.
        if (entry.target.matches(closing)) seen.closing = entry.isIntersecting || entry.boundingClientRect.top < 0;
        else seen.hero = entry.isIntersecting || entry.boundingClientRect.top > 0;
      }
      setShow(!seen.hero && !seen.closing);
    });
    [document.querySelector(heroButton), document.querySelector(closing)].forEach((element) => element && observer.observe(element));
    return () => observer.disconnect();
  }, [heroButton, closing]);
  return (
    <div className={`sticky-start sm:hidden ${show ? 'is-shown' : ''}`} aria-hidden={!show}>
      <Link to={to} tabIndex={show ? undefined : -1} className={`${buttonClass('primary')} w-full`}>
        {label} <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' />
      </Link>
    </div>
  );
}
