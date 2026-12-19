// Who may use the AI features, and how much. The AI costs real money per request, so it is off
// for everyone except the accounts listed in the environment, and every request is counted.
//   AI_ENABLED=false             turns every AI feature off at once
//   AI_ALLOWED_EMAILS=a@x,b@y    signed-in tutors (Google-verified email) who may use it
//   AI_ALLOWED_TUTOR_IDS=id1,id2 the same, by account id
// With neither list set, nobody may use it.
export const LIMITS = { perMinute: 6, perDay: 150, siteDay: 400 };
const MINUTE = 60_000;

const listFrom = (value) => new Set(String(value || '').split(/[\s,;]+/).map((item) => item.trim().toLowerCase()).filter(Boolean));
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

export function createAiGuard({ env = process.env, now = () => Date.now(), limits = LIMITS, log = console.log } = {}) {
  const enabled = String(env.AI_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
  const emails = listFrom(env.AI_ALLOWED_EMAILS);
  const ids = listFrom(env.AI_ALLOWED_TUTOR_IDS);
  const perTutor = new Map(); // id -> { day, count, recent: [times] }
  let site = { day: '', count: 0 };
  const today = () => new Date(now()).toISOString().slice(0, 10);

  const allowed = (tutor) => Boolean(enabled && tutor?.id && (ids.has(String(tutor.id).toLowerCase()) || (tutor.email && emails.has(String(tutor.email).toLowerCase()))));

  return {
    enabled,
    allowed,
    // Counts one AI request for this tutor, or refuses it. Logs counts only, never content.
    take(tutor, feature) {
      if (!allowed(tutor)) fail(403, 'This feature is not available on your account yet.');
      const day = today(), time = now();
      if (site.day !== day) site = { day, count: 0 };
      const mine = perTutor.get(tutor.id)?.day === day ? perTutor.get(tutor.id) : { day, count: 0, recent: [] };
      mine.recent = mine.recent.filter((at) => time - at < MINUTE);
      if (site.count >= limits.siteDay) fail(429, 'The AI helper has reached today\'s limit. It will be back tomorrow.');
      if (mine.count >= limits.perDay) fail(429, 'You have reached today\'s AI limit. It resets tomorrow.');
      if (mine.recent.length >= limits.perMinute) fail(429, 'Slow down a little: try again in a minute.');
      mine.count += 1; mine.recent.push(time); site.count += 1;
      perTutor.set(tutor.id, mine);
      log(`AI use: ${feature} by tutor ${tutor.id}, ${mine.count} today, ${site.count} on the site today.`);
    },
  };
}
