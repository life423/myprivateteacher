// The person behind My Private Teacher, kept in one place so a name or credential changes once.
// The About page, the home page and the About page's structured data (shared/seo.js) all read it.
export const FOUNDER = {
  name: 'Donna Clark',
  firstName: 'Donna',
  degree: 'M.S.',
  role: 'Founder and Educational Developer',
  credentials: [
    { short: 'LDT', long: 'Licensed Dyslexia Therapist' },
    { short: 'CALT', long: 'Certified Academic Language Therapist' },
    { short: 'QI', long: 'Qualified Instructor' },
    { short: '25 yrs', long: 'Dyslexia therapy' },
  ],
  // Structured literacy and dyslexia intervention programs she has trained in. Keep the count a
  // multiple of three: the About page lays them out three to a row so none sits alone.
  training: [
    'Take Flight', 'Preflight', 'Jet',
    'Wilson Reading System', 'Lindamood-Bell LiPS', 'Neuhaus',
    'Alphabetic Phonics', 'MTA', 'Project Read',
  ],
  // Her first name split into sounds for the About page: "nn" is one sound, so one tile.
  nameSounds: [
    { sound: 'D', kind: 'consonant' },
    { sound: 'o', kind: 'vowel' },
    { sound: 'nn', kind: 'consonant' },
    { sound: 'a', kind: 'vowel' },
  ],
  photo: { name: 'founder', dir: 'about', width: 800, height: 1200 },
};
