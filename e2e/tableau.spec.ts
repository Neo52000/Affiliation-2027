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

test('fonction confirmée, offre gratuite et remise à zéro', async ({ page }) => {
  await page.goto('/comparatif/classement');
  const rows = page.locator('#solutions tr');
  const total = await rows.count();
  const mobile = rows.filter({ hasText: 'Application mobile · Oui' });
  const expected = await mobile.count();
  expect(expected).toBeGreaterThan(0);
  expect(expected).toBeLessThan(total);
  await page.locator('#fonction').selectOption('app_mobile');
  await expect(page.locator('#solutions tr:visible')).toHaveCount(expected);
  await expect(mobile.and(page.locator('tr:visible'))).toHaveCount(expected);
  await page.locator('#gratuit').selectOption('oui');
  await expect(
    page.locator(
      '#solutions tr:visible:not([data-fonctions~="app_mobile"]), #solutions tr:visible[data-gratuit=""]',
    ),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(page.locator('#solutions tr:visible')).toHaveCount(total);
});

test('sélection conservée entre recherches et transmise au comparateur', async ({ page }) => {
  await page.goto('/comparatif/classement');
  const cases = page.locator('.choix input');
  for (let i = 0; i < 4; i++) await cases.nth(i).check();
  await expect(cases.nth(4)).toBeDisabled();
  await page.locator('#vider').click();
  await expect(cases.nth(4)).toBeEnabled();
  for (const slug of ['b2brouter', 'dext']) {
    await page.locator('#recherche').fill(slug);
    await page.locator('.choix input[value="' + slug + '"]').check();
  }
  await page.locator('#ouvrir').click();
  await expect(page.getByLabel('Logiciel 1', { exact: true })).toHaveValue('b2brouter');
  await expect(page.getByLabel('Logiciel 2', { exact: true })).toHaveValue('dext');
});

test('mobile : retirer un logiciel masqué sans perdre la recherche', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/comparatif/classement');
  const recherche = page.locator('#recherche');
  for (const slug of ['b2brouter', 'dext']) {
    await recherche.fill(slug);
    await page.locator('.choix input[value="' + slug + '"]').check();
  }
  await expect(page.locator('#ouvrir')).toBeVisible();
  await expect(page.locator('.choix input[value="b2brouter"]')).toBeHidden();
  await page.getByRole('button', { name: /Retirer B2Brouter/i }).click();
  await expect(recherche).toHaveValue('dext');
  await expect(page.locator('#ouvrir')).toBeHidden();
  const dernier = page.getByRole('button', { name: /Retirer Dext/i });
  await expect(dernier).toBeFocused();
  await dernier.press('Enter');
  await expect(recherche).toBeFocused();
  await expect(page.locator('#selection')).toBeHidden();
});
