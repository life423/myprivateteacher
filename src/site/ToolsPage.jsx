import { ArrowRight } from 'lucide-react';
import { Link } from '../router.jsx';
import { PageTop, SitePage, StartBand } from './SitePage.jsx';
import ToolArt from './ToolArt.jsx';
import { card } from '../landing/blocks.jsx';
import { TOOLS } from './tools.js';

// Every whiteboard tool in one place. Each card opens the tool's own page, which has a free demo.
export default function ToolsPage() {
  return (
    <SitePage current='tools'>
      <PageTop
        label='Free phonics tools'
        title='Everything on the lesson board'
        intro='Each tool works on its own, free, with no sign-up. In a live lesson they all sit on one board you share with your student.'
      >
        <ul className='mt-10 grid gap-5 sm:grid-cols-2 lg:gap-6'>
          {TOOLS.map((tool) => (
            <li key={tool.id} className='flex'>
              <Link to={tool.path} className={`site-card group flex w-full flex-col ${card} p-5 sm:p-6`}>
                <ToolArt id={tool.id} />
                <span className='mt-5 font-head text-card font-semibold'>{tool.name}</span>
                <span className='mt-1 text-base leading-relaxed text-slate-600'>{tool.line}</span>
                <span className='mt-auto flex items-center gap-1 pt-5 font-semibold text-violet-700'>
                  Try {tool.name.toLowerCase()} free <ArrowRight className='h-4 w-4 transition-transform group-hover:translate-x-0.5' aria-hidden='true' />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className='mt-8 text-base text-slate-600'>
          Looking for practice games?{' '}
          <Link to='/games' className='font-semibold text-violet-700 underline decoration-violet-300 underline-offset-4 hover:decoration-violet-700'>See the free reading games</Link>
        </p>
      </PageTop>
      <StartBand title='Use them together in a lesson' text='Letter tiles, sound boxes, writing lines, games and video, all on one shared board. Free during early access.' />
    </SitePage>
  );
}
