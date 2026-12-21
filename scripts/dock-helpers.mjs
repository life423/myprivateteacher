import { expect } from '@playwright/test';

// The teacher's teaching dock (wide screens) shows Letters, Materials and Games as tabs,
// with Pictures and Worksheets as the Materials tab's Pictures and Sheets shelves. Phones,
// short tablets and the student keep the older layout: Letters, Pictures and Worksheets tabs
// and a separate Games button. These helpers let one check drive either layout.

export const dockTabs = page => page.locator('[data-dock-tabs]');
export const inDock = page => dockTabs(page).isVisible();
const SHELVES = { Pictures: 'Pictures', Worksheets: 'Sheets' };

// The control that opens Games: the dock's Games tab, or the Games button elsewhere.
export function gamesOpener(page) {
  return dockTabs(page).getByRole('tab', { name: 'Games', exact: true })
    .or(page.getByRole('button', { name: 'Games', exact: true }));
}

// Leave Games for the given category. Outside the dock that is Return to materials, which
// goes back to the previous tab; in the dock the teacher picks a category tab.
export async function leaveGames(page, tab, click = locator => locator.click()) {
  const back = page.locator('[data-materials-workspace]').getByRole('button', { name: 'Return to materials', exact: true });
  if (await back.isVisible()) return click(back);
  return click(dockTabs(page).getByRole('tab', { name: SHELVES[tab] ? 'Materials' : tab, exact: true }));
}

// The given category is the one in view.
export async function expectTab(page, tab) {
  if (await inDock(page) && SHELVES[tab]) {
    await expect(dockTabs(page).getByRole('tab', { name: 'Materials', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radiogroup', { name: 'Materials shelf', exact: true }).getByRole('radio', { name: SHELVES[tab], exact: true })).toHaveAttribute('aria-checked', 'true');
  } else await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true');
}

// Open a category. Pictures and Worksheets open the whole library, as their tabs do
// outside the dock and the shelf's See all does inside it.
export async function materials(page, tab) {
  const back = page.locator('[data-materials-workspace]').getByRole('button', { name: 'Return to materials', exact: true });
  if (await back.isVisible()) await back.click();
  const shelf = SHELVES[tab];
  if (shelf && await inDock(page)) {
    await dockTabs(page).getByRole('tab', { name: 'Materials', exact: true }).click();
    const radio = page.getByRole('radiogroup', { name: 'Materials shelf', exact: true }).getByRole('radio', { name: shelf, exact: true });
    await radio.click();
    await expect(radio).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: `Browse all ${tab.toLowerCase()}`, exact: true }).click();
    return;
  }
  const target = page.getByRole('tab', { name: tab, exact: true });
  if (!await target.isVisible()) await page.getByRole('button', { name: 'Materials', exact: true }).click();
  await target.click();
}
