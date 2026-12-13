import { expect, test } from '@playwright/test';

const attendreHydratation = (page: import('@playwright/test').Page) =>
  page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);

test('comparateur : sélection préremplie et partageable, preuves et événement anonyme', async ({
  page,
}) => {
  const evenements: unknown[] = [];
  await page.route('**/api/mesure', async (route) => {
    evenements.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await page.goto('/outils/comparateur?outils=dext%2Cb2brouter');
  await attendreHydratation(page);
  const tableau = page.getByRole('region', { name: 'Comparaison des logiciels sélectionnés' });
  await expect(tableau).toContainText('Dext Facturation');
  await expect(tableau).toContainText('B2Brouter');
  await expect(tableau).toContainText('5 factures de vente par an');
  await expect(tableau).toContainText('Non inclus');
  await expect(page.getByLabel('Logiciel 1', { exact: true })).toHaveValue('dext');
  await page.getByLabel('Logiciel 2', { exact: true }).selectOption('axonaut');
  await page.getByLabel('Logiciel 3 (facultatif)', { exact: true }).selectOption('dougs');
  await page.getByRole('button', { name: 'Comparer ma sélection' }).click();
  await expect(tableau).toContainText('Axonaut');
  await expect(tableau).toContainText('Dougs Facturation');
  await expect(tableau).not.toContainText('B2Brouter');
  await expect(page).toHaveURL(/outils=dext%2Caxonaut%2Cdougs/);
  await expect
    .poll(() => evenements)
    .toContainEqual({ type: 'comparaison_lancee', outil: 'aucun', emplacement: 'comparateur' });
});

test('guide : seuls les plans documentés sont présentés comme gratuits', async ({ page }) => {
  await page.goto('/guides/logiciel-facturation-electronique-gratuit');
  const t = page.getByRole('region', { name: 'Périmètre des offres gratuites' });
  await expect(t).toContainText('Dext Facturation');
  await expect(t).toContainText('B2Brouter');
  await expect(t).toContainText('Non inclus');
  await expect(t).not.toContainText('Pennylane');
  await expect(page.getByRole('link', { name: 'sa fiche', exact: true })).toHaveAttribute(
    'href',
    '/logiciels/pennylane',
  );
});

test('budget : année 1 et récurrente diffèrent seulement des frais ponctuels', async ({ page }) => {
  await page.goto('/guides/prix-facturation-electronique');
  await attendreHydratation(page);
  await expect(page.getByText(/580,00.*HT/)).toBeVisible();
  await expect(page.getByText(/480,00.*HT/)).toBeVisible();
  await page.getByLabel('Frais ponctuels (activation, migration, formation) (€)').fill('0');
  await expect(page.getByText(/480,00.*HT/)).toHaveCount(2);
  await page.getByLabel('Nombre d’utilisateurs').fill('0');
  await expect(page.getByRole('alert')).toContainText('Renseignez');
});

test('comparateur : contenu lisible sans JavaScript et sans dépassement de la page sur mobile', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 812 },
  });
  const page = await ctx.newPage();
  await page.goto('/outils/comparateur');
  const t = page.getByRole('region', { name: 'Comparaison des logiciels sélectionnés' });
  await expect(t).toBeVisible();
  await expect(t).toContainText('Tiime');
  await expect(
    page.locator('.comparaison-apercu').getByText(/Ouverture du compte pro Tiime requise/),
  ).toBeVisible();
  // document measured in a context with scripts disabled using browser automation.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await ctx.close();
});
