import { expect, test } from './fixtures';

test('a mouse’s archive keeps its older costumes separate from game portraits', async ({ page }) => {
  await page.goto('/mice/white');
  const archive = page.getByRole('region', { name: 'Artwork archive' });
  await page.getByRole('link', { name: 'Artwork archive' }).click();
  await expect(archive).toBeInViewport();
  await expect(archive.getByRole('img')).toHaveCount(5);
  await expect(archive).toContainText('unconfirmed');
  await expect(page.getByRole('region', { name: 'Event portraits' }).getByRole('img')).toHaveCount(4);
  await expect(archive.getByRole('img').first()).toHaveJSProperty('complete', true);
  await expect
    .poll(() =>
      archive
        .getByRole('img')
        .first()
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.goto('/mice/glazed');
  await expect(archive).toHaveCount(0);
});

test('a historical item announcement keeps its source and caveat', async ({ page }) => {
  await page.goto('/items/dragon-ember');
  const archive = page.getByRole('region', { name: 'Artwork archive' });
  await expect(archive).toContainText('inventory is unconfirmed');
  await expect(archive.getByRole('link', { name: 'MouseHunt on Facebook' })).toHaveAttribute('href', /384951197241/);
});

test('Stuck Snowball shows the sizes hunters can still catch', async ({ page }) => {
  await page.goto('/mice/stuck-snowball');
  const sizes = page.getByRole('region', { name: 'Size by catch count' });
  await expect(sizes.getByRole('img')).toHaveCount(3);
  await expect(sizes).toContainText('31–50 catches');
  await expect(page.getByRole('region', { name: 'Artwork archive' })).toHaveCount(0);
});
