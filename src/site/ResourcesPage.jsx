import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, BadgeCheck, Calculator, Download, Eye, FileText } from 'lucide-react';
import { Link, onRouteChange, pushUrl } from '../router.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import { card } from '../landing/blocks.jsx';
import Photo from '../landing/Photo.jsx';
import { buttonClass, focusRing, textLink } from '../landing/ui.js';
import { FREE_RESOURCES, RESOURCE_CATEGORIES, REVIEWER, resourceHref } from '../../shared/freeResources.js';

// Free printables and online tools for tutors: each one a card with a picture (a PDF's first
// page, or the tool), what it's for, who reviewed it, and a one-click download or open. No sign-up. The All tab groups them by kind; each
// other tab is its own page (/resources/<category>) so it can be linked and found on its own.
// The files are made by scripts/make-free-resources.mjs.
const ALL = {
  heading: 'Free printables and tools for reading tutors',
  intro: 'Lesson plans, word lists and phonics charts for Orton-Gillingham and structured literacy tutoring, quick online calculators, and a checklist for parents, each reviewed by a Licensed Dyslexia Therapist. Download, print or use them online. No sign-up.',
};

const inCategory = (id) => FREE_RESOURCES.filter((resource) => resource.category === id);

// Each PDF can be read here before downloading: tapping its picture (or Preview) opens it in the
// reader (ResourceReader.jsx), whose code loads only then. The preview has its own address,
// /resources...?preview=<id>, so it can be shared, and Back closes it.
const loadReader = () => import('./ResourceReader.jsx');
const ResourceReader = lazy(loadReader);
const PDFS = new Map(FREE_RESOURCES.filter((r) => r.kind === 'pdf').map((r) => [r.id, r]));
const previewInUrl = () => {
  const id = new URLSearchParams(window.location.search).get('preview');
  return PDFS.has(id) ? id : null;
};
const withPreview = (id) => {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set('preview', id);
  else url.searchParams.delete('preview');
  return `${url.pathname}${url.search}${url.hash}`;
};
// Getting ready on hover or focus: the reader's code, and the first page at the size a laptop shows.
const warm = (id) => {
  void loadReader();
  const img = new Image();
  img.src = `/resources/pages/${id}-1-${window.devicePixelRatio > 1.2 ? 1600 : 800}.webp`;
};

// After the last page: the other PDFs of the same kind first, then the rest in order.
const nextAfter = (resource) => {
  const pdfs = [...PDFS.values()];
  const after = [...pdfs.slice(pdfs.indexOf(resource) + 1), ...pdfs.slice(0, pdfs.indexOf(resource))];
  return [...after.filter((r) => r.category === resource.category), ...after.filter((r) => r.category !== resource.category)].slice(0, 2);
};

// Each preview opened here is its own history entry, marked with how many previews deep it is
// since the list (a shared link opened straight away is 0), so Back to resources can step back
// to the list however the visitor moved with Back and Forward in between.
const DEPTH = 'mptPreviewDepth';
const depthHere = () => window.history.state?.[DEPTH] || 0;

function usePreview() {
  const [open, setOpen] = useState(null);
  const listY = useRef(0); // where the list was scrolled to, to come back to it
  const from = useRef(null); // the resource whose card opened it, to put focus back on
  const closing = useRef(false);
  useEffect(() => {
    const read = () => {
      let id = previewInUrl();
      // Stepped back as far as a shared link's preview: take it out of the address too.
      if (closing.current && id) {
        window.history.replaceState(window.history.state, '', withPreview(null));
        id = null;
      }
      closing.current = false;
      setOpen(id);
    };
    read();
    return onRouteChange(read); // Back and Forward, and a link to /resources (the header) while reading
  }, []);
  const show = useCallback((id) => {
    setOpen((current) => {
      if (!current) { listY.current = window.scrollY; from.current = id; }
      return id;
    });
    pushUrl(withPreview(id), { [DEPTH]: depthHere() + 1 });
  }, []);
  const close = useCallback(() => {
    const depth = depthHere();
    if (depth > 0) {
      closing.current = true;
      window.history.go(-depth);
    } else {
      window.history.replaceState(window.history.state, '', withPreview(null));
      setOpen(null);
    }
  }, []);
  // Back on the list: where the visitor was, with focus on the card they opened.
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    if (open) { wasOpen.current = true; return; }
    if (!wasOpen.current) return;
    wasOpen.current = false;
    if (!window.location.pathname.startsWith('/resources')) return; // left for another page
    window.scrollTo({ top: listY.current, behavior: 'instant' }); // the site scrolls smoothly; here, jump
    document.querySelector(`[data-preview-for="${from.current}"]`)?.focus({ preventScroll: true });
  }, [open]);
  return { open: open ? PDFS.get(open) : null, show, close };
}

export default function ResourcesPage({ category = null }) {
  const current = RESOURCE_CATEGORIES.find((c) => c.id === category);
  const preview = usePreview();
  const tabs = [{ id: null, name: 'All', to: '/resources', count: FREE_RESOURCES.length },
    ...RESOURCE_CATEGORIES.map((c) => ({ id: c.id, name: c.name, to: `/resources/${c.id}`, count: inCategory(c.id).length }))];
  // Reading a PDF: it takes the page's place, under the site's own header, with the footer below.
  if (preview.open) {
    return (
      <SitePage current='resources'>
        <Suspense fallback={<div className='desk-dots h-[calc(100dvh-4.5rem)] bg-paper' aria-hidden='true' />}>
          <ResourceReader key={preview.open.id} resource={preview.open} next={nextAfter(preview.open)} onClose={preview.close} onOpen={preview.show} />
        </Suspense>
      </SitePage>
    );
  }
  return (
    <SitePage current='resources'>
      <PageTop
        trail={current ? [['Free resources', '/resources'], [current.name]] : undefined}
        label={current ? undefined : 'Free resources'}
        title={current ? current.heading : ALL.heading}
        intro={current ? current.description : ALL.intro}
      >
        <nav aria-label='Kinds of resource' className='mt-8'>
          <ul className='flex flex-wrap gap-2'>
            {tabs.map((tab) => {
              const active = tab.id === (current?.id ?? null);
              return (
                <li key={tab.to}>
                  <Link
                    to={tab.to}
                    aria-current={active ? 'page' : undefined}
                    className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-base font-semibold transition-colors ${active ? 'border-ink bg-ink text-white' : 'border-slate-300 bg-white text-ink hover:border-ink'} ${focusRing}`}
                  >
                    {tab.name}
                    <span className={`rounded-full px-2 text-sm ${active ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}`}>{tab.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {current ? (
          <Cards resources={inCategory(current.id)} headingLevel='h2' className='mt-8' onPreview={preview.show} />
        ) : (
          RESOURCE_CATEGORIES.map((c) => (
            <section key={c.id} aria-labelledby={`kind-${c.id}`} className='mt-12 first-of-type:mt-10'>
              <div className='flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-paper-edge pb-3'>
                <div>
                  <h2 id={`kind-${c.id}`} className='font-head text-title font-bold'>{c.name}</h2>
                  <p className='mt-1 text-base text-slate-600'>{c.intro}</p>
                </div>
                <Link to={`/resources/${c.id}`} className={`${textLink} inline-flex items-center gap-1 text-base`}>
                  Only {c.name.toLowerCase()} <ArrowRight className='h-4 w-4' aria-hidden='true' />
                </Link>
              </div>
              <Cards resources={inCategory(c.id)} headingLevel='h3' className='mt-6' onPreview={preview.show} />
            </section>
          ))
        )}
        <p className='mt-10 max-w-2xl text-base leading-relaxed text-slate-600'>
          Free to use with your students and to share with other tutors. Looking for something to use on screen?{' '}
          <Link to='/tools' className={textLink}>Try the free online phonics tools</Link>.
        </p>
      </PageTop>
      <StartBand title='Teach the lesson you planned, online' text='Letter tiles, sound boxes, writing lines, games and video on one shared board. Free during early access.' />
    </SitePage>
  );
}

function Cards({ resources, headingLevel: Heading, className, onPreview }) {
  return (
    <ul className={`grid gap-6 md:grid-cols-2 lg:gap-7 ${className}`}>
      {resources.map((resource) => {
        const tool = resource.kind === 'tool';
        const Go = tool ? Link : 'a';
        const go = tool ? { to: resource.path } : { href: resourceHref(resource), download: true };
        // A PDF's picture opens the preview; a plain click or tap, not one that opens a new tab.
        const look = tool ? go : {
          href: `?preview=${resource.id}`,
          onClick: (e) => {
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            onPreview(resource.id);
          },
          onPointerEnter: () => warm(resource.id),
          onFocus: () => warm(resource.id),
        };
        const Picture = tool ? Link : 'a';
        return (
        <li key={resource.id} className='flex'>
          <article className={`flex w-full flex-col ${card} overflow-hidden`}>
            <Picture {...look} data-preview-for={tool ? undefined : resource.id} className={`group relative flex justify-center bg-[#eef0f6] px-8 pt-8 ${focusRing} focus-visible:-outline-offset-[3px]`} aria-label={tool ? `Open the ${resource.title}` : `Preview the ${resource.title} PDF`}>
              {/* Shown at most 280px wide, so a phone gets the 280px file and a sharp screen the 560px one. */}
              <Photo
                dir='resources'
                name={resource.id}
                widths={[280, 560]}
                sizes='280px'
                avif
                fallback={`/resources/${resource.id}.webp`}
                width={680}
                height={880}
                alt={tool ? `The ${resource.title}` : `First page of the ${resource.title}`}
                frameClass='w-full max-w-[280px]'
                className='block aspect-[680/880] h-auto w-full rounded-t-lg shadow-[0_18px_40px_-20px_rgba(15,23,42,0.45)] transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:group-hover:translate-y-0'
              />
              {!tool && (
                <span aria-hidden='true' className='pointer-events-none absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-ink/85 px-3.5 py-1.5 text-sm font-semibold text-white shadow-lg backdrop-blur transition-[opacity,transform] duration-200 [@media(hover:hover)]:translate-y-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:transition-none'>
                  <Eye className='h-4 w-4' /> Look inside
                </span>
              )}
            </Picture>
            <div className='flex flex-1 flex-col p-6'>
              <Heading className='font-head text-card font-semibold leading-snug'>{resource.title}</Heading>
              <p className='mt-2 text-base leading-relaxed text-slate-600'>{resource.line}</p>
              <p className='mt-3 flex items-center gap-2 text-sm text-slate-600'>
                {tool ? <Calculator className='h-4 w-4 shrink-0' aria-hidden='true' /> : <FileText className='h-4 w-4 shrink-0' aria-hidden='true' />} {resource.format}
              </p>
              {resource.reviewed && (
                <p className='mt-1.5 flex items-center gap-2 text-sm text-slate-600'>
                  <BadgeCheck className='h-4 w-4 shrink-0 text-good' aria-hidden='true' />
                  <span>Reviewed by <Link to='/about' className={textLink}>{REVIEWER}</Link></span>
                </p>
              )}
              <div className='mt-auto flex flex-col gap-3 pt-5'>
                <div className={tool ? 'flex' : 'grid gap-3 sm:flex sm:flex-wrap'}>
                  <Go {...go} className={buttonClass('primary')}>
                    {tool ? <>{resource.action} <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' /></> : <><Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF</>}
                  </Go>
                  {!tool && (
                    <a {...look} className={buttonClass('secondary')} aria-label={`Preview the ${resource.title}`}>
                      <Eye className='h-5 w-5 shrink-0' aria-hidden='true' /> Preview
                    </a>
                  )}
                </div>
                <p className='text-sm leading-relaxed text-slate-600'>
                  {resource.inApp.text}{' '}
                  <Link to={resource.inApp.to} className={`${textLink} inline-flex items-center gap-1`}>
                    See how <ArrowRight className='h-3.5 w-3.5' aria-hidden='true' />
                  </Link>
                </p>
              </div>
            </div>
          </article>
        </li>
        );
      })}
    </ul>
  );
}
