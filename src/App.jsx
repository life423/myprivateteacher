import { Suspense, useEffect } from 'react';
import { navigate, setPreloader, useRoute } from './router.jsx';
import { PageBoundary, PageLoading, lazyPage } from './lazyPage.jsx';
import { isRoomCode } from '../shared/whiteboard.js';
import { isLessonId } from '../shared/lessons.js';
import { pageFor } from '../shared/seo.js';
import { RESOURCE_CATEGORIES } from '../shared/freeResources.js';

const SITE = 'My Private Teacher';

// Every page downloads the first time it is opened, so a first visit only loads what it shows.
const LandingPage = lazyPage(() => import('./landing/LandingPage.jsx'));
const GamesPage = lazyPage(() => import('./games/GamesPage.jsx'));
const ToolsPage = lazyPage(() => import('./site/ToolsPage.jsx'));
const SoundBoxesPage = lazyPage(() => import('./site/SoundBoxesPage.jsx'));
const LetterTilesPage = lazyPage(() => import('./site/LetterTilesPage.jsx'));
const MouthPicturesPage = lazyPage(() => import('./site/MouthPicturesPage.jsx'));
const PhonicsWhiteboardPage = lazyPage(() => import('./site/PhonicsWhiteboardPage.jsx'));
const HowItWorksPage = lazyPage(() => import('./site/HowItWorksPage.jsx'));
const AboutPage = lazyPage(() => import('./site/AboutPage.jsx'));
const ResourcesPage = lazyPage(() => import('./site/ResourcesPage.jsx'));
const FluencyCalculatorPage = lazyPage(() => import('./site/free/FluencyCalculatorPage.jsx'));
const NonsenseWordGeneratorPage = lazyPage(() => import('./site/free/NonsenseWordGeneratorPage.jsx'));
const TutoringRateCalculatorPage = lazyPage(() => import('./site/free/TutoringRateCalculatorPage.jsx'));
const LoginPage = lazyPage(() => import('./account/LoginPage.jsx'));
const PreparationPage = lazyPage(() => import('./lessons/PreparationPage.jsx'));
const CalendarPage = lazyPage(() => import('./scheduling/CalendarPage.jsx'));
const ScheduledStart = lazyPage(() => import('./scheduling/ScheduledStart.jsx'));
const InvoicesPage = lazyPage(() => import('./invoices/InvoicesPage.jsx'));
const ReportsPage = lazyPage(() => import('./reports/ReportsPage.jsx'));
const TeachGate = lazyPage(() => import('./account/TeachGate.jsx'));
const AdminPage = lazyPage(() => import('./admin/AdminPage.jsx'));
const TermsPage = lazyPage(() => import('./legal/TermsPage.jsx'));
const PrivacyPage = lazyPage(() => import('./legal/PrivacyPage.jsx'));
const ArticulationGallery = lazyPage(() => import('./dev/ArticulationGallery.jsx'));
const ArticulationCardsGallery = lazyPage(() => import('./dev/ArticulationCardsGallery.jsx'));
const PhonemeArticulationGallery = lazyPage(() => import('./dev/PhonemeArticulationGallery.jsx'));
const PhonemeArticulationPage = lazyPage(() =>
  import('./dev/PhonemeArticulationGallery.jsx').then((m) => ({ default: m.PhonemeArticulationPage })),
);
const ArticulationCardPage = lazyPage(() =>
  import('./dev/ArticulationCardsGallery.jsx').then((m) => ({ default: m.ArticulationCardPage })),
);
const PhonemeSeparationGame = lazyPage(() => import('./phoneme-pop/components/PhonemeSeparationGame.jsx'));
const BingoSolo = lazyPage(() => import('./bingo/BingoSolo.jsx'));
const BridgeSolo = lazyPage(() => import('./bridge/BridgeSolo.jsx'));
const LadderSolo = lazyPage(() => import('./ladder/LadderSolo.jsx'));
const WhiteboardLobby = lazyPage(() => import('./whiteboard/WhiteboardLobby.jsx'));
const NotFoundPage = lazyPage(() => import('./NotFoundPage.jsx'));
const TutorRoom = lazyPage(() => import('./whiteboard/TutorRoom.jsx'));
const StudentRoom = lazyPage(() => import('./whiteboard/StudentRoom.jsx'));
const LessonWrapUp = lazyPage(() => import('./whiteboard/LessonWrapUp.jsx'));

// Old addresses and where they moved. A first visit is pointed there before the app starts;
// MovedTo covers an old link followed from inside the app.
const MOVED = { '/activities': '/games', '/join': '/whiteboard' };
const moved = MOVED[window.location.pathname];
if (moved) window.history.replaceState(window.history.state, '', `${moved}${window.location.search}${window.location.hash}`);
// A slashed address (/about/) is shown without the slash. replaceState, not a redirect: some browsers
// kept an old 301 from /about to /about/, and a redirect back would loop.
else if (window.location.pathname.length > 1 && window.location.pathname.endsWith('/')) {
  window.history.replaceState(window.history.state, '', `${window.location.pathname.replace(/\/+$/, '')}${window.location.search}${window.location.hash}`);
}

// Replaces an old address with its new one, without adding a history entry.
function MovedTo({ to }) {
  useEffect(() => {
    navigate(`${to}${window.location.search}${window.location.hash}`, { replace: true });
  }, [to]);
  return <PageLoading />;
}

// The page for a path: its title, what to show, and the code it needs (fetched together, not one after another).
function page(rawPath) {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath; // /about/ is /about, as on the server
  const one = (title, Page, props = {}) => ({ title, needs: [Page], element: <Page {...props} /> });
  if (path.startsWith('/dev/phoneme-articulation/')) return one('Phoneme articulation card', PhonemeArticulationPage, { id: path.split('/').pop() });
  if (path === '/dev/phoneme-articulation') return one('Phoneme articulation cards', PhonemeArticulationGallery);
  if (path.startsWith('/dev/articulation-cards/')) return one('Articulation card', ArticulationCardPage, { id: path.split('/').pop() });
  if (path === '/dev/articulation-cards') return one('Articulation cards', ArticulationCardsGallery);
  if (path === '/dev/articulation') return one('Articulation gallery', ArticulationGallery);
  if (path === '/lessons') return one('Prepare lesson', PreparationPage);
  if (path === '/calendar') return one('Calendar', CalendarPage);
  if (path === '/reports') return one('Progress reports', ReportsPage);
  if (path === '/invoices' || path === '/invoices/new' || (path.startsWith('/invoices/') && isLessonId(path.slice('/invoices/'.length)))) return one('Invoices', InvoicesPage, { id: path === '/invoices' ? null : path.slice('/invoices/'.length) });
  if (path.startsWith('/lessons/') && isLessonId(path.slice('/lessons/'.length))) return one('Prepare lesson', PreparationPage, { id: path.slice('/lessons/'.length) });
  if (path === '/login') return one('Sign in', LoginPage);
  if (path === '/admin') return one('Admin', AdminPage);
  if (path === '/terms') return one('Terms of Service', TermsPage);
  if (path === '/privacy') return one('Privacy Policy', PrivacyPage);
  if (path === '/account') return one('Your account', LoginPage);
  // The app is free: there's no trial or checkout. Old links go straight to teaching (which
  // asks a signed-out tutor to sign in with Google first) or to the account page.
  if (path === '/trial') return { title: 'Lesson', needs: [TeachGate], element: <MovedTo to='/whiteboard/teach' /> };
  if (path === '/billing/done') return { title: 'Your account', needs: [LoginPage], element: <MovedTo to='/account' /> };
  if (path === '/tools') return one('Tools', ToolsPage);
  if (path === '/sound-boxes') return one('Sound boxes', SoundBoxesPage);
  if (path === '/letter-tiles') return one('Letter tiles', LetterTilesPage);
  if (path === '/mouth-pictures') return one('Mouth pictures', MouthPicturesPage);
  if (path === '/phonics-whiteboard') return one('Phonics whiteboard', PhonicsWhiteboardPage);
  if (path === '/how-it-works') return one('How it works', HowItWorksPage);
  if (path === '/about') return one('About', AboutPage);
  if (path === '/resources') return one('Free resources', ResourcesPage);
  if (path === '/resources/reading-fluency-calculator') return one('Reading fluency calculator', FluencyCalculatorPage);
  if (path === '/resources/nonsense-word-generator') return one('Nonsense word generator', NonsenseWordGeneratorPage);
  if (path === '/resources/tutoring-rate-calculator') return one('Tutoring rate calculator', TutoringRateCalculatorPage);
  if (path.startsWith('/resources/') && RESOURCE_CATEGORIES.some((c) => c.id === path.slice('/resources/'.length))) return one('Free resources', ResourcesPage, { category: path.slice('/resources/'.length) });
  if (path === '/games') return one('Reading games', GamesPage);
  // The old activities page moved to /games; keep its links and bookmarks working.
  if (path === '/activities') return { title: 'Reading games', needs: [GamesPage], element: <MovedTo to='/games' /> };
  if (path === '/sound-bingo') return one('Sound Bingo', BingoSolo);
  if (path === '/phoneme-pop') return one('Phoneme Pop', PhonemeSeparationGame);
  if (path === '/word-ladder') return one('Word Ladder', LadderSolo);
  // Alphabet Bridge is run from the whiteboard; this is solo practice
  if (path === '/bridge') return one('Alphabet Bridge', BridgeSolo);
  // The short address a tutor can say out loud: myprivateteacher.com/join.
  if (path === '/join') return { title: 'Start or join a lesson', needs: [WhiteboardLobby], element: <MovedTo to='/whiteboard' /> };
  // A student on the join page needs the lesson next: fetch it while they type the code.
  if (path === '/whiteboard') return { ...one('Start or join a lesson', WhiteboardLobby), soon: [StudentRoom] };
  if (path === '/whiteboard/done') return one('Lesson finished', LessonWrapUp);
  if (path === '/whiteboard/teach') {
    return {
      title: 'Lesson',
      needs: [TeachGate, ScheduledStart, TutorRoom],
      element: (
        <TeachGate>
          <ScheduledStart><TutorRoom /></ScheduledStart>
        </TeachGate>
      ),
    };
  }
  const code = path.startsWith('/whiteboard/') ? path.slice('/whiteboard/'.length) : '';
  if (isRoomCode(code)) return { title: 'Your lesson', needs: [StudentRoom], element: <StudentRoom key={code} code={code} /> };
  if (path === '/' || path === '') return { title: null, needs: [LandingPage], element: <LandingPage /> };
  // Anything else isn't a page here (the server answers it with a 404).
  return one('Page not found', NotFoundPage);
}

// Links start fetching their page's code as soon as a pointer or finger is on them.
setPreloader((to) => {
  if (typeof to !== 'string' || !to.startsWith('/')) return; // only this site's pages
  page(new URL(to, window.location.origin).pathname).needs.forEach((Page) => Page.preload());
});

// Waits for the first page's code, so the app's first render replaces the prerendered page
// with the same page (no loading screen in between).
export function firstPageReady(path = window.location.pathname) {
  return Promise.all(page(path).needs.map((Page) => Page.ready()));
}

export default function App() {
  const path = useRoute();
  const { title, needs, element, soon = [] } = page(path);
  needs.forEach((Page) => Page.preload()); // all of a page's code at once
  // A public page keeps the search title and description the server gave it (shared/seo.js), so
  // Google sees the same ones after the app runs; other pages get a short tab title.
  useEffect(() => {
    const seo = pageFor(path);
    document.title = seo.kind === 'public' ? seo.title : title ? `${title} · ${SITE}` : SITE;
    document.querySelector("meta[name='description']")?.setAttribute('content', seo.description);
  }, [path, title]);
  // The page that usually comes next, fetched in the background once this one is up.
  useEffect(() => {
    if (!soon.length) return undefined;
    const timer = setTimeout(() => soon.forEach((Page) => Page.preload()), 800);
    return () => clearTimeout(timer);
  }, [path]);
  // The Suspense boundary stays put across pages, so the current page stays on screen while the
  // next one's code downloads; the error boundary starts fresh on each page.
  return (
    <Suspense fallback={<PageLoading />}>
      <PageBoundary key={path}>{element}</PageBoundary>
    </Suspense>
  );
}
