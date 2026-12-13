import { expect, test } from '@playwright/test';

test('tableau mobile : recherche, détail et réinitialisation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/comparatif/classement');
  const rows = page.locator('#solutions tr:visible');
  const total = await rows.count();
  expect(total).toBeGreaterThan(1);
  await page.locator('#recherche').fill('b2brouter');
  await expect(rows).toHaveCount(1);
  await rows.locator('summary').click();
  await expect(rows).toContainText('Export comptable');
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(rows).toHaveCount(total);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
