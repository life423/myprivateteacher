import { ArrowRight, BadgeCheck, Calculator, Download, FileText } from 'lucide-react';
import { Link } from '../router.jsx';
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

export default function ResourcesPage({ category = null }) {
  const current = RESOURCE_CATEGORIES.find((c) => c.id === category);
  const tabs = [{ id: null, name: 'All', to: '/resources', count: FREE_RESOURCES.length },
    ...RESOURCE_CATEGORIES.map((c) => ({ id: c.id, name: c.name, to: `/resources/${c.id}`, count: inCategory(c.id).length }))];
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
          <Cards resources={inCategory(current.id)} headingLevel='h2' className='mt-8' />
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
              <Cards resources={inCategory(c.id)} headingLevel='h3' className='mt-6' />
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

function Cards({ resources, headingLevel: Heading, className }) {
  return (
    <ul className={`grid gap-6 md:grid-cols-2 lg:gap-7 ${className}`}>
      {resources.map((resource) => {
        const tool = resource.kind === 'tool';
        const Go = tool ? Link : 'a';
        const go = tool ? { to: resource.path } : { href: resourceHref(resource), download: true };
        return (
        <li key={resource.id} className='flex'>
          <article className={`flex w-full flex-col ${card} overflow-hidden`}>
            <Go {...go} className='group flex justify-center bg-[#eef0f6] px-8 pt-8' aria-label={tool ? `Open the ${resource.title}` : `Download the ${resource.title} PDF`}>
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
            </Go>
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
                <Go {...go} className={`${buttonClass('primary')} self-start`}>
                  {tool ? <>{resource.action} <ArrowRight className='h-5 w-5 shrink-0' aria-hidden='true' /></> : <><Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF</>}
                </Go>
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
