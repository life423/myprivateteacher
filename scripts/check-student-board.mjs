import assert from 'node:assert/strict';
import { join } from 'node:path';
import { expect } from '@playwright/test';

export async function checkSoundBoxView(room, { lessonSizes, countOnBoth, activate, out }) {
  const { tutor, student, mobile } = room;
  const sizes = lessonSizes(mobile);
  const selectCount = async count => {
    await tutor.getByRole('group', { name: 'Sound boxes', exact: true }).getByRole('button', { name: String(count), exact: true }).click();
    await countOnBoth(room, '[data-sound-box]', count);
    await student.bringToFront();
  };
  const verify = async (page, count) => {
    // A rotation can replace the stage. Check the rendered row after layout
    // settles, including WebKit's delayed update of the SVG viewBox.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(async () => {
      const result = await page.locator('[data-board-surface]').evaluate(surface => {
        const board = surface.getBoundingClientRect();
        const boxes = [...surface.querySelectorAll('[data-sound-box]')].map(box => box.getBoundingClientRect());
        return {
          margin: Math.round(Math.min(boxes[0].left - board.left, board.right - boxes.at(-1).right)),
          spacing: boxes[1].left - boxes[0].left,
          above: boxes[0].top - board.top, below: board.bottom - boxes[0].bottom,
          visibleCounters: surface.querySelectorAll('[data-sound-counter]:not([aria-hidden])').length,
          reachable: boxes.every(r => surface.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))),
        };
      });
      const at = JSON.stringify({ ...page.viewportSize(), count, ...result });
      assert(result.margin >= 8 && result.above >= 0 && result.below >= 0, `Clipped sound boxes at ${at}`);
      assert.equal(result.visibleCounters, count, `Inaccessible sound counters at ${at}`);
      assert(result.reachable, `Covered sound box at ${at}`);
      assert(result.spacing >= 43.99, `Overlapping touch targets at ${at}`);
    }).toPass({ timeout: 2500, intervals: [100, 250] });
  };
  await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
  await tutor.getByRole('switch', { name: 'Student tools', exact: true }).click();
  await tutor.keyboard.press('Escape');
  for (const count of [3, 5, 2, 4]) {
    await selectCount(count);
    await verify(student, count);
    for (const [width, height] of sizes) {
      await student.setViewportSize({ width, height });
      await verify(student, count);
      if (count === 5 || width === 393) await student.screenshot({ path: join(out, `boxes-${count}-${width}x${height}.png`) });
    }
    if (mobile) {
      await student.setViewportSize({ width: 393, height: 852 });
      await verify(student, count);
      await activate(room, student.getByRole('button', { name: 'Focus mode', exact: true }));
      await verify(student, count);
      await activate(room, student.getByRole('button', { name: 'Exit focus', exact: true }));
      await verify(student, count);
    }
  }
  if (mobile) {
    await selectCount(5);
    await student.reload();
    await countOnBoth(room, '[data-sound-box]', 5);
    await verify(student, 5);
    for (const index of [0, 4]) {
      const rect = await student.locator(`[data-sound-box="${index}"]`).boundingBox();
      const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
      if (room.cdp) await student.touchscreen.tap(x, y);
      else await student.mouse.click(x, y);
      await tutor.locator(`[data-sound-box="${index}"][data-sound-pressed="true"]`).waitFor();
    }
    await tutor.setViewportSize({ width: 375, height: 667 });
    await tutor.bringToFront();
    await verify(tutor, 5);
  }
  return { sizes, counts: [2, 3, 4, 5] };
}

export async function checkStudentControls(room, { lessonSizes, countOnBoth, activate, materials, out, root }) {
  const { tutor, student, mobile } = room;
  const button = name => student.getByRole('button', { name, exact: true });
  const leave = button('Leave');
  const dialog = student.getByRole('dialog', { name: 'Leave this lesson?' });
  const sizes = lessonSizes(mobile);
  await materials(tutor, 'Pictures');
  await tutor.locator('input[type="file"][accept="image/*"]').first().setInputFiles(join(root, 'src/whiteboard/fixtures/lip-biter-240.jpg'));
  await countOnBoth(room, '[data-picture-piece]', 1);
  await tutor.getByRole('button', { name: 'Lesson controls', exact: true }).click();
  await tutor.getByRole('switch', { name: 'Student tools', exact: true }).click();
  await tutor.keyboard.press('Escape');
  await student.bringToFront();
  await student.getByText(/Your tutor turned on your tools/).waitFor({ state: 'hidden' });
  assert.equal(await button('Lesson controls').count(), 0);
  const checkFooter = async () => {
    const problems = await student.locator('[data-board-footer]').evaluate(footer => {
      const buttons = [...footer.querySelectorAll('button')];
      const invalid = buttons.filter(element => {
        const r = element.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || !element.contains(hit);
      });
      const errors = invalid.map(el => el.getAttribute('aria-label'));
      if (footer.scrollWidth > footer.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth) errors.push('overflow');
      if (!footer.querySelector('[data-board-fit] + [data-board-focus]')) errors.push('Focus position');
      return errors;
    });
    assert.deepEqual(problems, [], JSON.stringify(student.viewportSize()));
  };
  for (const [width, height] of sizes) {
    await student.setViewportSize({ width, height });
    await student.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await leave.waitFor();
    await checkFooter();
    if (width === 320 || width === 393) {
      await activate(room, student.getByRole('button', { name: /^Board layers/ }));
      const panel = await student.getByRole('region', { name: 'Board layers' }).boundingBox();
      assert(panel.x >= 0 && panel.x + panel.width <= width, 'Layers must fit inside the phone');
      await activate(room, button('Close layers'));
    }
    await student.screenshot({ path: join(out, `student-footer-${width}x${height}.png`) });
    if (mobile) await activate(room, button('Focus mode'));
    else await button('Focus mode').press('Enter');
    await button('Exit focus').waitFor();
    assert.equal(await leave.isVisible(), false);
    await checkFooter();
    if (width === 320) await student.screenshot({ path: join(out, 'student-focus-320.png') });
    await activate(room, button('Exit focus'));
    await activate(room, leave);
    await dialog.waitFor();
    assert(await button('Stay').evaluate(el => document.activeElement === el));
    if ([320, 393, 740, 768, 1440].includes(width)) await student.screenshot({ path: join(out, `student-leave-${width}.png`) });
    await activate(room, button('Stay'));
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(await student.evaluate(() => window.smokeSent.some(m => m.t === 'leave')), false);
  }
  await leave.press('Enter');
  await dialog.waitFor();
  await student.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert(await leave.evaluate(el => document.activeElement === el));
  if (mobile) await student.setViewportSize({ width: 393, height: 852 });
  await tutor.bringToFront();
  await tutor.getByRole('button', { name: 'Games', exact: true }).click();
  for (const [start, stop] of [['Start the bridge', 'Put the bridge away'], ['Start Phoneme Pop', 'Put Phoneme Pop away']]) {
    await tutor.getByRole('button', { name: start, exact: true }).click();
    await student.locator('[data-board-surface]').waitFor({ state: 'hidden' });
    await activate(room, button('Focus mode'));
    await activate(room, button('Exit focus'));
    await tutor.getByRole('button', { name: stop, exact: true }).click();
    await student.locator('[data-board-surface]').waitFor();
  }
  await student.bringToFront();
  await activate(room, leave);
  await activate(room, button('Leave lesson'));
  await student.waitForURL('**/whiteboard');
  await tutor.waitForFunction(() => window.smokeReceived.findLast(m => m.t === 'presence')?.student === false);
  return { sizes, games: 2, confirmedLeave: true };
}
