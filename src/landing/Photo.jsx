// A site photo as WebP sized for the screen, with the JPG for browsers without WebP.
// Written as one piece of HTML on purpose: built element by element (as React does), Safari
// starts downloading the JPG before it sees the WebP sources, and so fetches both.
// Files live at /<dir>/<name>-<width>.webp for each width, plus /<dir>/<name>.jpg.
const attr = (value) => String(value).replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/</g, '&lt;');

export default function Photo({
  name, width, height, alt, className,
  dir = 'landing',
  widths = [640, 1200],
  sizes = '(min-width: 1024px) 560px, 100vw',
  first = false,
  frameClass = '',
}) {
  const srcset = widths.map((w) => `/${dir}/${name}-${w}.webp ${w}w`).join(', ');
  const html =
    `<picture class='block h-full'>` +
    `<source type='image/webp' srcset='${attr(srcset)}' sizes='${attr(sizes)}'>` +
    `<img src='/${dir}/${name}.jpg' width='${width}' height='${height}' alt='${attr(alt)}' class='${attr(className)}' decoding='async' ` +
    (first ? `fetchpriority='high'` : `loading='lazy'`) +
    `></picture>`;
  return <div className={frameClass} dangerouslySetInnerHTML={{ __html: html }} />;
}
