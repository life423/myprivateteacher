// Which browser pages may act on this server. Browsers send an Origin header that a
// page's script cannot forge, so comparing it with the host the request was sent to
// tells a page served by this site apart from a page on another website.
//
// Comparing with the request's own host, rather than a fixed list of addresses, keeps
// one rule for every environment: myprivateteacher.com, the built app on :8080, and
// the Vite dev server on whatever port it runs (it proxies with the browser's Host).

export function sameOrigin(origin, host) {
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host.toLowerCase();
  } catch {
    return false;
  }
}

// The classroom socket accepts its own site's pages, plus any other origin listed in
// EXTRA_ORIGINS (comma-separated, e.g. a preview front end on another host). A socket
// request without an Origin is not from a browser page and is refused.
export function socketOrigins({ canonicalHost, extra = '' } = {}) {
  const listed = new Set([
    ...(canonicalHost ? [`https://${canonicalHost}`] : []),
    ...extra.split(',').map((origin) => origin.trim()).filter(Boolean),
  ]);
  return (origin, host) => Boolean(origin) && (listed.has(origin) || sameOrigin(origin, host));
}
