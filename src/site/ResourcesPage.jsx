import { ArrowRight, Download, FileText } from 'lucide-react';
import { Link } from '../router.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import { card } from '../landing/blocks.jsx';
import { buttonClass, focusRing, textLink } from '../landing/ui.js';
import { FREE_RESOURCES, RESOURCE_CATEGORIES } from '../../shared/freeResources.js';

// Free printables for tutors: each one a card with a picture of its first page, what it's for,
// and a one-click download. No sign-up. Tabs narrow them by kind; each tab is its own page
// (/resources/<category>) so it can be linked and found on its own. The files are made by
// scripts/make-free-resources.mjs.
const ALL = {
  heading: 'Free printables for reading tutors',
  intro: 'Lesson plans, word lists and phonics charts for Orton-Gillingham and structured literacy tutoring. Download, type in them or print them. No sign-up.',
};

export default function ResourcesPage({ category = null }) {
  const current = RESOURCE_CATEGORIES.find((c) => c.id === category);
  const shown = current ? FREE_RESOURCES.filter((r) => r.category === current.id) : FREE_RESOURCES;
  const tabs = [{ id: null, name: 'All', to: '/resources', count: FREE_RESOURCES.length },
    ...RESOURCE_CATEGORIES.map((c) => ({ id: c.id, name: c.name, to: `/resources/${c.id}`, count: FREE_RESOURCES.filter((r) => r.category === c.id).length }))];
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
        <ul className='mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-7'>
          {shown.map((resource) => (
            <li key={resource.id} className='flex'>
              <article className={`flex w-full flex-col ${card} overflow-hidden`}>
                <a href={`/resources/${resource.id}.pdf`} download className='group block bg-[#eef0f6] px-8 pt-8' aria-label={`Download the ${resource.title} PDF`}>
                  <img
                    src={`/resources/${resource.id}.webp`}
                    width='680'
                    height='880'
                    alt={`First page of the ${resource.title}`}
                    loading='lazy'
                    decoding='async'
                    className='mx-auto block h-auto w-full max-w-[300px] rounded-t-lg shadow-[0_18px_40px_-20px_rgba(15,23,42,0.45)] transition-transform duration-200 group-hover:-translate-y-1 motion-reduce:group-hover:translate-y-0'
                  />
                </a>
                <div className='flex flex-1 flex-col p-6'>
                  <p className='text-sm font-semibold text-violet-700'>{RESOURCE_CATEGORIES.find((c) => c.id === resource.category).name}</p>
                  <h2 className='mt-1 font-head text-card font-semibold'>{resource.title}</h2>
                  <p className='mt-2 text-base leading-relaxed text-slate-600'>{resource.line}</p>
                  <p className='mt-3 flex items-center gap-2 text-sm text-slate-600'>
                    <FileText className='h-4 w-4 shrink-0' aria-hidden='true' /> {resource.format}
                  </p>
                  <div className='mt-auto flex flex-col gap-4 pt-6'>
                    <a href={`/resources/${resource.id}.pdf`} download className={`${buttonClass('primary')} self-start`}>
                      <Download className='h-5 w-5 shrink-0' aria-hidden='true' /> Download PDF
                    </a>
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
          ))}
        </ul>
        <p className='mt-8 max-w-2xl text-base leading-relaxed text-slate-600'>
          Free to use with your students and to share with other tutors. Looking for something to use on screen?{' '}
          <Link to='/tools' className={textLink}>Try the free online phonics tools</Link>.
        </p>
      </PageTop>
      <StartBand title='Teach the lesson you planned, online' text='Letter tiles, sound boxes, writing lines, games and video on one shared board. Free during early access.' />
    </SitePage>
  );
}
