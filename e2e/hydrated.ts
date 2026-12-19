import type { Page } from '@playwright/test';

/**
 * Wait until React has taken over the element. A development server hydrates slowly, and what's typed before then
 * is lost. A list that reads its filters from the address shows a stand-in first, which React replaces: the
 * stand-in's field never passes this check, so passing it also means the real list is on the page.
 */
export async function hydrated(page: Page, selector = 'main input') {
  await page.waitForFunction(
    (target) => Object.keys(document.querySelector(target) ?? {}).some((key) => key.startsWith('__reactProps')),
    selector,
  );
}
