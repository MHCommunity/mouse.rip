import { expect, test } from './fixtures';

test('a limited edition trap says how hunters got it and links its MHWiki page', async ({ page }) => {
  await page.goto('/items/candy-crusher-weapon');
  await expect(page.getByRole('heading', { name: 'How to get it' })).toBeVisible();
  await expect(
    page.getByText('The Bonbon Gummy Globlin Mouse dropped this trap during the 2015 Halloween event.'),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'MHWiki', exact: true }).first()).toHaveAttribute(
    'href',
    'https://mhwiki.hitgrab.com/wiki/index.php/Candy_Crusher_Trap',
  );
  await expect(page.getByText('No verified source')).toHaveCount(0);
});

test('items from one event year share a record', async ({ page }) => {
  for (const slug of ['christmas-cactus-weapon', 'harrowing-holiday-harp-weapon']) {
    await page.goto('/items/' + slug);
    await expect(
      page.getByText('The 2017 Great Winter Hunt Trapsmith sold this trap for 150,000 gold and 1 Nugget of Nougat.'),
    ).toBeVisible();
  }
});
