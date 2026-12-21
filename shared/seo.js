// What search engines and link previews see for each page: its title, description, canonical
// address and structured data, and whether it should be indexed at all. The server puts these
// into each page's HTML before any JavaScript runs, and builds /sitemap.xml from the public ones.
import { isRoomCode } from './whiteboard.js';
import { isLessonId } from './lessons.js';
import { FOUNDER } from './founder.js';
import { FREE_RESOURCES, RESOURCE_CATEGORIES, resourceHref } from './freeResources.js';

const SITE_NAME = 'My Private Teacher';
const SITE_URL = 'https://myprivateteacher.com';
const OG_IMAGE = `${SITE_URL}/og-site.jpg`; // a new name, so sites that cached the old picture fetch this one
// The link-preview picture for the games pages (scripts/make-share-images.mjs makes both).
const OG_GAMES_IMAGE = `${SITE_URL}/og-games.jpg`;
const shareImage = (page) => page.image || (page.path === '/games' || GAME_PAGES.some(game => game.path === page.path) ? OG_GAMES_IMAGE : OG_IMAGE);

// The founder, as search engines read her: who designed the site and why her word counts.
const PERSON_ID = `${SITE_URL}/about#founder`;
const LICENSES = FOUNDER.credentials.filter((c) => !/^\d/.test(c.short)); // not the "25 yrs" tile
const PERSON = {
  '@type': 'Person',
  '@id': PERSON_ID,
  name: FOUNDER.name,
  honorificSuffix: FOUNDER.degree,
  jobTitle: FOUNDER.role,
  image: `${SITE_URL}/${FOUNDER.photo.dir}/${FOUNDER.photo.name}.jpg`,
  url: `${SITE_URL}/about`,
  worksFor: { '@id': `${SITE_URL}/#organization` },
  description: `${LICENSES.map((c) => c.long).join(', ')} with 25 years in dyslexia therapy, trained in Orton-Gillingham and Alphabetic Phonics programs.`,
  knowsAbout: ['Dyslexia therapy', 'Structured literacy', 'Orton-Gillingham', 'Alphabetic Phonics', 'Multisensory reading instruction', ...FOUNDER.training],
  hasCredential: [
    ...LICENSES.map((c) => ({ '@type': 'EducationalOccupationalCredential', name: c.long, alternateName: c.short, credentialCategory: 'certification' })),
    { '@type': 'EducationalOccupationalCredential', name: "Master's degree in Educational Administration", credentialCategory: 'degree' },
  ],
  memberOf: [
    { '@type': 'Organization', name: 'Academic Language Therapy Association', alternateName: 'ALTA', url: 'https://www.altaread.org/' },
    { '@type': 'Organization', name: 'International Dyslexia Association', alternateName: 'IDA', url: 'https://dyslexiaida.org/' },
  ],
};

const ORGANIZATION = {
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/icon-512.png`,
  description: 'An online lesson workspace for dyslexia therapists and structured literacy tutors, designed by a Licensed Dyslexia Therapist.',
  founder: { '@id': PERSON_ID },
};

// A game page: a free practice activity, playable without an account.
const game = ({ path, name, title, description, skill, prerender = true }) => ({
  path,
  title: `${title} · ${SITE_NAME}`,
  description,
  prerender,
  changefreq: 'monthly',
  priority: 0.8,
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name,
      description,
      url: `${SITE_URL}${path}`,
      learningResourceType: 'Game',
      teaches: skill,
      educationalUse: 'Practice',
      inLanguage: 'en',
      isAccessibleForFree: true,
      audience: { '@type': 'EducationalAudience', educationalRole: ['student', 'teacher'] },
      provider: { '@id': ORGANIZATION['@id'] },
    },
    breadcrumbs([['Reading games', '/games'], [name, path]]),
  ],
});

function breadcrumbs(trail) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Home', '/'], ...trail].map(([name, path], index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${SITE_URL}${path}` })),
  };
}

const GAME_PAGES = [
  game({
    path: '/word-ladder',
    name: 'Word Ladder',
    title: 'Word Ladder: change one sound at a time',
    description: 'A free phonics word ladder. Hear each word, then change one sound at a time with letter tiles to climb from one word to the next. Short vowels, blends, digraphs, vowel teams and bossy R.',
    skill: 'Phoneme substitution and decoding',
  }),
  game({
    path: '/sound-bingo',
    name: 'Sound Bingo',
    title: 'Sound Bingo: hear a sound, find its spelling',
    description: 'A free phonics bingo game. Listen to a sound, tap the letters that spell it, and fill a row, column or diagonal to win. Practice sound-to-spelling links for reading and spelling.',
    skill: 'Sound-to-spelling correspondence',
  }),
  game({
    path: '/phoneme-pop',
    name: 'Phoneme Pop',
    title: 'Phoneme Pop: split words into sounds',
    description: 'A free phoneme segmentation game. Hear a word, split it into its separate sounds, and build it back again. Practice for phonemic awareness and spelling.',
    skill: 'Phoneme segmentation and blending',
  }),
  game({
    path: '/bridge',
    name: 'Alphabet Bridge',
    title: 'Alphabet Bridge: put letters in order',
    description: 'A free alphabet order game. Drag the missing letters into the gaps to finish the bridge, at easy, medium or hard levels.',
    skill: 'Alphabet sequence',
  }),
];

// A tool page: one whiteboard tool, with a free demo that works without an account.
const tool = ({ path, name, title, description, skill }) => ({
  path,
  title: `${title} · ${SITE_NAME}`,
  description,
  prerender: true,
  changefreq: 'monthly',
  priority: 0.8,
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'LearningResource',
      name,
      description,
      url: `${SITE_URL}${path}`,
      learningResourceType: 'Interactive resource',
      teaches: skill,
      educationalUse: ['Instruction', 'Practice'],
      inLanguage: 'en',
      isAccessibleForFree: true,
      audience: { '@type': 'EducationalAudience', educationalRole: ['teacher', 'student'] },
      provider: { '@id': ORGANIZATION['@id'] },
    },
    breadcrumbs([['Tools', '/tools'], [name, path]]),
  ],
});

export const TOOL_PAGES = [
  tool({
    path: '/sound-boxes',
    name: 'Sound boxes',
    title: 'Free online sound boxes (Elkonin boxes) for phonics',
    description: 'Free online sound boxes, also called Elkonin boxes. Hear a word, push one counter into a box for each sound, then see the letters. Use them on your own or with a student in a live lesson.',
    skill: 'Phoneme segmentation',
  }),
  tool({
    path: '/letter-tiles',
    name: 'Letter tiles',
    title: 'Free online letter tiles for phonics and spelling',
    description: 'Free digital letter tiles in sound colors: vowels amber, consonants white. Build a word, then change one tile to make the next. Works on a phone, tablet or computer, and in a live lesson.',
    skill: 'Decoding, encoding and phoneme substitution',
  }),
  tool({
    path: '/mouth-pictures',
    name: 'Mouth pictures',
    title: 'Phonics mouth pictures: mouth shapes for every sound',
    description: 'Free phonics mouth pictures. Pick a sound to see the mouth shape from the front and the side, read what the lips and tongue do, and hear the sound.',
    skill: 'Articulation of English speech sounds',
  }),
  tool({
    path: '/phonics-whiteboard',
    name: 'Phonics whiteboard',
    title: 'Online whiteboard for tutoring reading and phonics',
    description: 'A shared online whiteboard for reading and spelling lessons: handwriting lines, pens, letter tiles, sound boxes, pages, your own worksheets and video, on any device. Try the writing paper free.',
    skill: 'Handwriting, reading and spelling instruction',
  }),
];

// The free printables page, or one of its tabs: a list of the PDFs and online tools it shows.
function resourcesPage({ path, title, description, category = null, priority }) {
  const shown = category ? FREE_RESOURCES.filter((resource) => resource.category === category.id) : FREE_RESOURCES;
  return {
    path,
    title,
    description,
    prerender: true,
    changefreq: 'monthly',
    priority,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: category ? category.heading : 'Free resources',
        url: `${SITE_URL}${path}`,
        // Donna checks every printable before it goes up.
        ...(shown.every((resource) => resource.reviewed) ? { reviewedBy: { '@id': PERSON_ID } } : {}),
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: shown.map((resource, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'LearningResource',
              name: resource.title,
              description: resource.line,
              url: `${SITE_URL}${resourceHref(resource)}`,
              ...(resource.kind === 'pdf' ? { encodingFormat: 'application/pdf' } : {}),
              image: `${SITE_URL}/resources/${resource.id}.webp`,
              learningResourceType: resource.kind === 'pdf' ? 'Printable' : 'Interactive tool',
              isAccessibleForFree: true,
              inLanguage: 'en',
              audience: { '@type': 'EducationalAudience', educationalRole: resource.category === 'for-parents' ? 'parent' : 'teacher' },
              publisher: { '@id': ORGANIZATION['@id'] },
            },
          })),
        },
      },
      breadcrumbs(category ? [['Free resources', '/resources'], [category.name, path]] : [['Free resources', '/resources']]),
    ],
  };
}

// A free online tool on /resources: its own page, under its tab in the trail.
function freeToolPage({ id, title, description }) {
  const resource = FREE_RESOURCES.find((r) => r.id === id);
  const category = RESOURCE_CATEGORIES.find((c) => c.id === resource.category);
  return {
    path: resource.path,
    title: `${title} · ${SITE_NAME}`,
    description,
    prerender: true,
    changefreq: 'monthly',
    priority: 0.8,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: resource.title,
        url: `${SITE_URL}${resource.path}`,
        description: resource.line,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        provider: { '@id': ORGANIZATION['@id'] },
      },
      ...(resource.reviewed ? [{ '@context': 'https://schema.org', '@type': 'WebPage', url: `${SITE_URL}${resource.path}`, name: resource.title, reviewedBy: { '@id': PERSON_ID } }] : []),
      breadcrumbs([['Free resources', '/resources'], [category.name, `/resources/${category.id}`], [resource.title, resource.path]]),
    ],
  };
}

const FREE_TOOL_PAGES = [
  freeToolPage({
    id: 'reading-fluency-calculator',
    title: 'Free reading fluency calculator (WCPM) with timer',
    description: 'Free reading fluency calculator: time a reading, enter words read and errors, and get words correct per minute (WCPM) and accuracy. Built-in one-minute timer and a progress record.',
  }),
  freeToolPage({
    id: 'nonsense-word-generator',
    title: 'Nonsense word generator for phonics, free and printable',
    description: 'Free nonsense word generator for phonics: pick CVC, digraphs, blends, silent e, vowel teams or r-controlled vowels and get a fresh list of made-up words to print or copy.',
  }),
  freeToolPage({
    id: 'tutoring-rate-calculator',
    title: 'Tutoring rate calculator: what to charge per session',
    description: 'Free tutoring rate calculator: work out what to charge per session from your income goal, costs, cancellations and unpaid planning time, with your real hourly rate.',
  }),
];

// Public pages, in sitemap order.
export const PUBLIC_PAGES = [
  {
    path: '/',
    title: `Online whiteboard for Orton-Gillingham & dyslexia tutoring · ${SITE_NAME}`,
    description: 'An online whiteboard for Orton-Gillingham and dyslexia tutoring: letter tiles, Elkonin sound boxes, mouth pictures, your worksheets, video and phonics games. Designed by a dyslexia therapist.',
    prerender: true,
    changefreq: 'weekly',
    priority: 1,
    jsonLd: [
      { '@context': 'https://schema.org', ...ORGANIZATION },
      { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: SITE_NAME, url: `${SITE_URL}/`, publisher: { '@id': ORGANIZATION['@id'] } },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: `${SITE_URL}/`,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        description: 'A live online lesson workspace for dyslexia therapists, Orton-Gillingham and structured literacy tutors: shared whiteboard, video, letter tiles, sound boxes and reading games.',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        provider: { '@id': ORGANIZATION['@id'] },
      },
    ],
  },
  {
    path: '/tools',
    title: `Free online phonics tools for tutors · ${SITE_NAME}`,
    description: 'Free multisensory phonics tools for online tutoring: Elkonin sound boxes, digital letter tiles, phonics mouth pictures and a phonics whiteboard. Try each free, no sign-up.',
    prerender: true,
    changefreq: 'monthly',
    priority: 0.9,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Tools',
        url: `${SITE_URL}/tools`,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: TOOL_PAGES.map((page, index) => ({ '@type': 'ListItem', position: index + 1, url: `${SITE_URL}${page.path}`, name: page.jsonLd[0].name })),
        },
      },
      breadcrumbs([['Tools', '/tools']]),
    ],
  },
  ...TOOL_PAGES,
  {
    path: '/games',
    title: `Free phonics games online for reading practice · ${SITE_NAME}`,
    description: 'Free phonics games for reading and spelling practice: Word Ladder, Sound Bingo, Phoneme Pop and Alphabet Bridge. Play on your own, or use them in a live lesson.',
    prerender: true,
    changefreq: 'weekly',
    priority: 0.9,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Reading games',
        url: `${SITE_URL}/games`,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: GAME_PAGES.map((page, index) => ({ '@type': 'ListItem', position: index + 1, url: `${SITE_URL}${page.path}`, name: page.jsonLd[0].name })),
        },
      },
      breadcrumbs([['Reading games', '/games']]),
    ],
  },
  ...GAME_PAGES,
  resourcesPage({
    path: '/resources',
    title: `Free Orton-Gillingham printables and tools for tutors · ${SITE_NAME}`,
    description: 'Free for reading tutors: an Orton-Gillingham lesson plan template, nonsense word lists, phonics charts, a fluency calculator, a word generator and a dyslexia checklist for parents.',
    priority: 0.9,
  }),
  ...RESOURCE_CATEGORIES.map((category) => resourcesPage({
    path: `/resources/${category.id}`,
    title: `${category.title} · ${SITE_NAME}`,
    description: category.description,
    category,
    priority: 0.8,
  })),
  ...FREE_TOOL_PAGES,
  {
    path: '/how-it-works',
    title: `How online dyslexia tutoring works, start to finish · ${SITE_NAME}`,
    description: 'How an online reading lesson works: plan the words and worksheets, share a four-digit code, teach on one shared board with video, and finish with a game. Works on laptops, iPads and phones.',
    prerender: true,
    changefreq: 'monthly',
    priority: 0.8,
    jsonLd: [breadcrumbs([['How it works', '/how-it-works']])],
  },
  {
    path: '/about',
    title: `About: designed by a dyslexia therapist · ${SITE_NAME}`,
    description: `Meet ${FOUNDER.name}, ${FOUNDER.degree}, a Licensed Dyslexia Therapist and CALT with 25 years in dyslexia therapy, who designed this online lesson space for structured literacy.`,
    prerender: true,
    changefreq: 'yearly',
    priority: 0.6,
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About My Private Teacher', url: `${SITE_URL}/about`, about: { '@id': ORGANIZATION['@id'] }, mainEntity: { '@id': PERSON_ID } },
      { '@context': 'https://schema.org', ...PERSON },
      breadcrumbs([['About', '/about']]),
    ],
  },
  {
    path: '/terms',
    title: `Terms of Service · ${SITE_NAME}`,
    description: `The terms for using ${SITE_NAME}, the online lesson workspace for dyslexia tutors and their students.`,
    prerender: true,
    changefreq: 'yearly',
    priority: 0.2,
  },
  {
    path: '/privacy',
    title: `Privacy Policy · ${SITE_NAME}`,
    description: `How ${SITE_NAME} collects, uses and protects information from tutors, students and families.`,
    prerender: true,
    changefreq: 'yearly',
    priority: 0.2,
  },
];

const PUBLIC = new Map(PUBLIC_PAGES.map((page) => [page.path, page]));

// Pages that exist but shouldn't be in search results: signed-in tools, lesson rooms and the
// join page (a form for a code, with nothing to read).
const PRIVATE_TITLES = {
  '/whiteboard': 'Start or join a lesson',
  '/whiteboard/teach': 'Lesson',
  '/whiteboard/done': 'Lesson finished',
  '/login': 'Sign in',
  '/account': 'Your account',
  '/admin': 'Admin',
  '/lessons': 'Prepare lesson',
  '/calendar': 'Calendar',
  '/invoices': 'Invoices',
  '/invoices/new': 'Invoices',
  '/reports': 'Progress reports',
  '/trial': 'Lesson',
  '/billing/done': 'Your account',
};

// Old addresses that moved for good, and /join, the short way to the student's code page.
export const MOVED = { '/activities': '/games', '/join': '/whiteboard' };

// What the server should answer for a path the app handles: a public page, a private page, a
// permanent move, or not found. Mirrors the routes in src/App.jsx.
export function pageFor(pathname) {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (PUBLIC.has(path)) return { kind: 'public', path, ...PUBLIC.get(path) };
  if (MOVED[path]) return { kind: 'moved', path, to: MOVED[path] };
  const privateTitle = PRIVATE_TITLES[path]
    || (path.startsWith('/whiteboard/') && isRoomCode(path.slice('/whiteboard/'.length)) && 'Your lesson')
    || (path.startsWith('/lessons/') && isLessonId(path.slice('/lessons/'.length)) && 'Prepare lesson')
    || (path.startsWith('/invoices/') && isLessonId(path.slice('/invoices/'.length)) && 'Invoices')
    || (path.startsWith('/dev/') && 'Development');
  if (privateTitle) return { kind: 'private', path, title: `${privateTitle} · ${SITE_NAME}`, description: PUBLIC.get('/').description };
  return { kind: 'missing', path, title: `Page not found · ${SITE_NAME}`, description: PUBLIC.get('/').description };
}

const escapeHtml = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// JSON inside a <script> must never close the tag early.
const jsonForScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// The <head> tags for a page, replacing the generic ones in index.html.
export function headTags(page) {
  const indexable = page.kind === 'public';
  const url = `${SITE_URL}${page.path === '/' ? '/' : page.path}`;
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name='description' content='${escapeHtml(page.description)}' />`,
  ];
  if (indexable) {
    tags.push(
      `<link rel='canonical' href='${escapeHtml(url)}' />`,
      `<meta property='og:url' content='${escapeHtml(url)}' />`,
      `<meta property='og:title' content='${escapeHtml(page.title)}' />`,
      `<meta property='og:description' content='${escapeHtml(page.description)}' />`,
      `<meta property='og:image' content='${escapeHtml(shareImage(page))}' />`,
      `<meta name='twitter:image' content='${escapeHtml(shareImage(page))}' />`,
    );
    for (const data of page.jsonLd || []) tags.push(`<script type='application/ld+json'>${jsonForScript(data)}</script>`);
  } else {
    tags.push(`<meta name='robots' content='noindex' />`);
  }
  return tags.join('\n    ');
}

// The generic tags in index.html that headTags replaces.
const GENERIC = [
  /<title>[^<]*<\/title>\s*/,
  /<meta name='description'[^>]*>\s*/,
  /<meta property='og:url'[^>]*>\s*/,
  /<meta property='og:title'[^>]*>\s*/,
  /<meta property='og:description'[^>]*>\s*/,
  /<meta property='og:image' [^>]*>\s*/,
  /<meta name='twitter:image'[^>]*>\s*/,
];

// index.html (as built) with this page's head tags, and its prerendered body if there is one.
export function pageHtml(shell, page, body = '') {
  let html = shell;
  for (const pattern of GENERIC) html = html.replace(pattern, '');
  html = html.replace('</head>', `  ${headTags(page)}\n  </head>`);
  if (body) html = html.replace("<div id='root'></div>", `<div id='root'>${body}</div>`);
  return html;
}

export function sitemapXml(pages = PUBLIC_PAGES, lastmod = null) {
  const entries = pages.map((page) => [
    '  <url>',
    `    <loc>${escapeHtml(`${SITE_URL}${page.path}`)}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    `    <changefreq>${page.changefreq}</changefreq>`,
    `    <priority>${page.priority.toFixed(1)}</priority>`,
    '  </url>',
  ].join('\n'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}
