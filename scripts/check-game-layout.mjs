import { expect } from '@playwright/test';

// During a game each person must still see the other's face: a live picture,
// big enough to read an expression (not a postage stamp), with nothing laid
// over the face. Call buttons may sit over its lower edge and your own
// picture over its top right corner.
export async function visibleVideo(page) {
  const video = page.locator('[data-video-media] .camera-frame > video');
  await expect(video).toBeInViewport({ ratio: .98 });
  await expect.poll(() => video.evaluate(el => {
    const r = el.getBoundingClientRect();
    const short = Math.min(innerWidth, innerHeight);
    const problems = [];
    if (!(el.videoWidth > 0)) problems.push('no frames');
    if (r.width < Math.max(96, Math.min(180, short * .25)) || r.height < Math.max(72, Math.min(135, short * .19)))
      problems.push(`too small: ${Math.round(r.width)}x${Math.round(r.height)} at ${innerWidth}x${innerHeight}`);
    for (const [x, y] of [[.5, .4], [.45, .3]])
      if (document.elementFromPoint(r.x + r.width * x, r.y + r.height * y) !== el) problems.push(`covered at ${x},${y}: ${Math.round(r.width)}x${Math.round(r.height)} at ${innerWidth}x${innerHeight}`);
    return problems;
  })).toEqual([]);
}

// The teacher shouldn't have to scroll for a turn action, even when the
// puzzle itself needs to scroll. The student's board has no teacher dock.
export async function checkGameDock(tutor, student, game) {
  await expect(student.locator('[data-tutor-game], .tb-controls')).toHaveCount(0);
  const dock = tutor.locator(`[data-tutor-game="${game}"]`);
  await expect(dock.locator('.tb-actions')).toBeVisible();
  await visibleVideo(tutor);
  await visibleVideo(student);
  await expect.poll(() => dock.locator('button:visible').evaluateAll(buttons =>
    buttons.filter(el => {
      if (el.closest('.tb-field')) return false;
      const r = el.getBoundingClientRect();
      return r.width < 43.9 || r.height < 43.9 ||
        !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }).map(el => el.ariaLabel || el.textContent)
  )).toEqual([]);
  await checkFieldSlots(dock, game);
}

// The teacher's field restyles the shared boards through data-slot hooks.
// A board that loses its hook would quietly fall back to the student sizing.
async function checkFieldSlots(dock, game) {
  const problems = await dock.locator('.tb-field').evaluate((field, game) => {
    const short = field.clientHeight < 21 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const expected = {
      ladder: [['chain', 'justifyContent', 'center']],
      bridge: [['bridge-sky', 'paddingLeft', '5.6px'], ['bridge', 'columnGap', null]],
      phoneme: short ? [['pop-bubbles', 'rowGap', '5.6px']] : [],
    }[game] || [];
    return expected.flatMap(([slot, prop, value]) => {
      const el = field.querySelector(`[data-slot="${slot}"]`);
      if (!el) return [`missing ${slot}`];
      const actual = getComputedStyle(el)[prop];
      return value === null || actual === value ? [] : [`${slot} ${prop} is ${actual}`];
    });
  }, game);
  if (problems.length) throw new Error(`Teacher ${game} field: ${problems.join(', ')}`);
}
