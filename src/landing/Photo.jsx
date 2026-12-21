// A site photo sized for the screen: AVIF (when made, see scripts/make-photo-sizes.mjs), then
// WebP, then one plain file for browsers without either.
// Written as one piece of HTML on purpose: built element by element (as React does), Safari
// starts downloading the fallback before it sees the sources, and so fetches both.
// Files live at /<dir>/<name>-<width>.webp (and .avif) for each width; the fallback defaults to
// /<dir>/<name>.jpg. width and height are the photo's shape, so the page never jumps as it loads.
const attr = (value) => String(value).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');

export default function Photo({
  name, width, height, alt, className,
  dir = 'landing',
  widths = [640, 1200],
  sizes = '(min-width: 1024px) 560px, 100vw',
  avif = false,
  fallback = `/${dir}/${name}.jpg`,
  first = false,
  frameClass = '',
}) {
  const srcset = (ext) => widths.map((w) => `/${dir}/${name}-${w}.${ext} ${w}w`).join(', ');
  const source = (ext) => `<source type='image/${ext}' srcset='${attr(srcset(ext))}' sizes='${attr(sizes)}'>`;
  const html =
    `<picture class='block h-full'>` +
    (avif ? source('avif') : '') +
    source('webp') +
    `<img src='${attr(fallback)}' width='${width}' height='${height}' alt='${attr(alt)}' class='${attr(className)}' decoding='async' ` +
    (first ? `fetchpriority='high'` : `loading='lazy'`) +
    `></picture>`;
  return <div className={frameClass} dangerouslySetInnerHTML={{ __html: html }} />;
}
