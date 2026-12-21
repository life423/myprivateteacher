// Makes the extra sizes and AVIF copies of the public site's photos, so each screen downloads
// the smallest file that still looks sharp. Run once after adding or replacing a photo:
//   npm i --no-save sharp && node scripts/make-photo-sizes.mjs
// Each photo is read from its largest WebP (the master), resized, and written beside it as
// <name>-<width>.webp (and <name>-<width>.avif for screenshots and printables). Existing files
// are left as they are, so a photo never changes how it looks; only missing sizes are added, and
// the crop is never changed. Photos of people stay WebP only: at the same file size AVIF smooths
// skin and hair, which changes how the person looks.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { FREE_RESOURCES } from '../shared/freeResources.js';

const pub = fileURLToPath(new URL('../public/', import.meta.url));

// [folder, name, master file, widths, also AVIF]
const photos = [
  ['about', 'founder', 'founder-1490.webp', [480, 640, 800, 960, 1200, 1490], false],
  ['landing', 'phoneme-pop', 'phoneme-pop-1200.webp', [640, 960, 1200], true],
  ['landing', 'cam-tutor', 'cam-tutor-320.webp', [160, 320], false],
  ['landing', 'cam-student', 'cam-student-320.webp', [160, 320], false],
];
// Free resource previews: 680px masters at /resources/<id>.webp, shown at most 280px wide.
for (const { id } of FREE_RESOURCES) photos.push(['resources', id, `${id}.webp`, [280, 560], true]);

for (const [dir, name, master, widths, avif] of photos) {
  const source = join(pub, dir, master);
  for (const width of widths) {
    const base = join(pub, dir, `${name}-${width}`);
    const resized = () => sharp(source).resize({ width, withoutEnlargement: true });
    if (!existsSync(`${base}.webp`)) await resized().webp({ quality: 80, effort: 6 }).toFile(`${base}.webp`);
    if (avif && !existsSync(`${base}.avif`)) await resized().avif({ quality: 55, effort: 7 }).toFile(`${base}.avif`);
  }
}
console.log(`Checked ${photos.length} photos.`);
