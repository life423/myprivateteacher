import { expect } from '@playwright/test';

export async function visibleVideo(page) {
  const video = page.locator('[data-video-media] .camera-frame > video');
  await expect(video).toBeInViewport({ ratio: .98 });
  await expect.poll(() => video.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.videoWidth > 0 && r.width > 0 && r.height > 0 &&
      document.elementFromPoint(r.x+r.width/2,r.y+r.height/2) === el;
  })).toBe(true);
}

// The teacher shouldn't have to scroll for a turn action, even when the
// puzzle itself needs to scroll. The student's board has no teacher dock.
export async function checkGameDock(tutor, student, game) {
  await expect(student.locator('[data-tutor-game], .tb-controls')).toHaveCount(0);
  const dock = tutor.locator(`[data-tutor-game="${game}"]`);
  await expect(dock.locator('.tb-actions')).toBeVisible();
  await visibleVideo(tutor);
  await expect.poll(() => dock.locator('button:visible').evaluateAll(buttons =>
    buttons.filter(el => {
      if (el.closest('.tb-field')) return false;
      const r = el.getBoundingClientRect();
      return r.width < 43.9 || r.height < 43.9 ||
        !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }).map(el => el.ariaLabel || el.textContent)
  )).toEqual([]);
}
