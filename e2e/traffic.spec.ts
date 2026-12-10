import { expect, test } from '@playwright/test';
const hydrater = (page: import('@playwright/test').Page) =>
  page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);

test('simulateur des flux : une vente B2C n’envoie aucune réponse fiscale au serveur', async ({
  page,
}) => {
  const evenements: unknown[] = [];
  await page.route('**/api/mesure', async (route) => {
    evenements.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await page.goto('/outils/flux');
  await hydrater(page);
  await page.getByLabel(/Votre structure est-elle assujettie/).selectOption('assujetti');
  await page.getByLabel(/nature fiscale/).selectOption('dans-champ');
  await page.getByLabel(/À qui vendez-vous/).selectOption('non-assujetti');
  await page.getByLabel(/opération relève-t-elle du reporting/).selectOption('hors');
  await page.getByRole('button', { name: 'Voir mon analyse' }).click();
  const result = page.getByRole('region', { name: 'Résultat de l’analyse des flux' });
  await expect(result).toBeVisible();
  await expect(
    result.locator('article').filter({ hasText: 'Réception des factures fournisseurs' }),
  ).toContainText('Concerné');
  await expect(
    result.locator('article').filter({ hasText: 'Émission électronique de cette vente' }),
  ).toContainText('Non concerné');
  await expect(
    result.locator('article').filter({ hasText: 'E-reporting de transaction' }),
  ).toContainText('Concerné');
  await expect
    .poll(() => evenements)
    .toContainEqual({ type: 'flux_analyse', outil: 'aucun', emplacement: 'flux' });
  await result.getByRole('link', { name: 'Comparer les logiciels', exact: true }).click();
  await expect(page).toHaveURL(/\/outils\/comparateur/);
  await expect
    .poll(() => evenements)
    .toContainEqual({ type: 'clic_parcours', outil: 'aucun', emplacement: 'flux-comparateur' });
});

test('guide associations : parcours explicite et pas de PA imposée à toutes', async ({ page }) => {
  const evenements: unknown[] = [];
  await page.route('**/api/mesure', async (route) => {
    evenements.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await page.goto('/guides/facturation-electronique-association');
  await expect(
    page.getByText('Toutes les associations ne doivent pas choisir une plateforme agréée.'),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Vérifier mes flux si je suis assujetti' }).click();
  await expect(page).toHaveURL(/\/outils\/flux/);
  await expect
    .poll(() => evenements)
    .toContainEqual({
      type: 'clic_parcours',
      outil: 'aucun',
      emplacement: 'guide-associations-flux',
    });
});

test('données publiques cohérentes : JSON, CSV et page de téléchargement', async ({
  page,
  request,
}) => {
  await page.goto('/ressources');
  await expect(page.getByRole('link', { name: 'Télécharger le CSV' })).toHaveAttribute(
    'href',
    '/donnees/offres-pa.csv',
  );
  const j = await request.get('/donnees/offres-pa.json');
  expect(j.ok()).toBe(true);
  const d = await j.json();
  expect(d.logiciels.length).toBeGreaterThanOrEqual(19);
  expect(d.logiciels.some((o: { slug: string }) => o.slug === 'dext')).toBe(true);
  expect(
    d.logiciels.find((o: { slug: string }) => o.slug === 'pennylane').offre_gratuite,
  ).toBeNull();
  const c = await request.get('/donnees/offres-pa.csv');
  expect(c.ok()).toBe(true);
  const csv = await c.text();
  expect(csv).toContain('"designation_source"');
  expect(csv).toContain('"dext"');
  expect(csv.split('\r\n').length).toBe(d.logiciels.length + 2);
});

test('guides caisse et SCI et simulateur : contenu lisible sans JS sur mobile', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 812 },
  });
  const page = await context.newPage();
  for (const path of [
    '/guides/e-reporting-caisse-commerce',
    '/guides/facturation-electronique-sci',
    '/outils/flux',
    '/ressources',
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(375);
  }
  await context.close();
});
