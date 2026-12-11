import { expect, test, type Page } from '@playwright/test';

const hydrater = (page: Page) =>
  page.waitForFunction(() => document.querySelectorAll('astro-island[ssr]').length === 0);
const sansDebordement = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );

test('accueil : recherche métier immédiate, insensible aux accents et au clavier', async ({
  page,
}) => {
  const mesures: unknown[] = [];
  await page.route('**/api/mesure', async (route) => {
    mesures.push(route.request().postDataJSON());
    await route.fulfill({ status: 204 });
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/');
  const recherche = page.getByLabel('Recherchez votre métier');
  await hydrater(page);
  await expect(recherche).toBeInViewport();
  await recherche.fill('artisan');
  await expect(
    page.locator('#recherche-metier-resultats a[href="/metiers/artisanat"]'),
  ).toBeVisible();
  await recherche.fill('LIBRAIRE PAPETIER');
  const fiche = page.locator(
    '#recherche-metier-resultats a[href="/facturation-electronique/libraire-papetier"]',
  );
  await expect(fiche).toBeVisible();
  await recherche.press('Tab');
  await expect(fiche).toBeFocused();
  await fiche.press('Enter');
  await expect(page).toHaveURL(/\/facturation-electronique\/libraire-papetier/);
  await expect(page.locator('#choix-rapide-metier')).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Comparer ces logiciels' })).toBeVisible();
  await expect
    .poll(() => mesures)
    .toContainEqual({
      type: 'clic_parcours',
      outil: 'aucun',
      emplacement: 'accueil-recherche-metier',
    });
  expect(JSON.stringify(mesures)).not.toContain('LIBRAIRE');
});

test('catalogue : filtre fondé sur les preuves, prix HT et sélection entre les filtres', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/logiciels');
  await expect(
    page.locator('[data-catalogue]').first().getByText('Abonnement relevé sur 12 mois'),
  ).toBeInViewport();
  const gratuit = page.getByLabel('Offre gratuite', { exact: true });
  await gratuit.selectOption('reception');
  expect(await page.locator('[data-catalogue]:visible').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-catalogue]:visible:not([data-reception="true"])').count()).toBe(
    0,
  );
  await gratuit.selectOption('');
  await page.getByLabel('Trier par').selectOption('prix');
  const prix = await page
    .locator('[data-catalogue][data-prix-ht]')
    .evaluateAll((els) => els.map((e) => Number((e as HTMLElement).dataset['prixHt'])));
  expect(prix).toEqual([...prix].sort((a, b) => a - b));
  const recherche = page.getByLabel('Nom ou public cible');
  await recherche.fill('Axonaut');
  await page.getByRole('checkbox', { name: 'Comparer Axonaut', exact: true }).check();
  await expect(page.locator('#catalogue-selection')).toBeInViewport();
  await recherche.fill('Tiime');
  await page.getByRole('checkbox', { name: 'Comparer Tiime', exact: true }).check();
  await expect(page.locator('#catalogue-selection-compte')).toContainText('2 / 4');
  await page.getByRole('link', { name: 'Comparer ma sélection' }).click();
  await hydrater(page);
  await expect(page.getByLabel('Logiciel 1', { exact: true })).toHaveValue('axonaut');
  await expect(page.getByLabel('Logiciel 2', { exact: true })).toHaveValue('tiime');
});

test('catalogue : limite de quatre, retrait et sélection préservée', async ({ page }) => {
  await page.goto('/logiciels');
  const options = page.locator('[data-catalogue-choix]');
  for (let i = 0; i < 4; i++) await options.nth(i).check();
  await expect(page.locator('#catalogue-selection-compte')).toContainText('4 / 4');
  await expect(options.nth(4)).toBeDisabled();
  await page.locator('#catalogue-selection-noms button').first().click();
  await expect(options.nth(4)).toBeEnabled();
  await expect(page.locator('#catalogue-selection-compte')).toContainText('3 / 4');
  await page.getByRole('button', { name: 'Vider', exact: true }).click();
  await expect(page.locator('#catalogue-selection')).toBeHidden();
  await expect(page.locator('[data-catalogue-choix]:checked')).toHaveCount(0);
});

test('comparateur : espaces de lecture équilibrés pour quatre logiciels sur ordinateur', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/outils/comparateur?outils=tiime,dougs,axonaut,b2brouter');
  await hydrater(page);
  await expect(page.locator('.comparaison-apercu')).toHaveCount(4);
  const tailles = await page
    .locator('.comparaison-matrice thead th')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(tailles[0]! / tailles.reduce((a, b) => a + b, 0)).toBeLessThan(0.35);
  expect(Math.max(...tailles.slice(1)) - Math.min(...tailles.slice(1))).toBeLessThan(3);
  const scroll = page.locator('.comparaison-scroll');
  expect(await scroll.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(2);
  await sansDebordement(page);
  await page.goto('/guides/logiciel-facturation-electronique-gratuit');
  const region = page.locator('.comparaison-gratuit-table');
  await expect(region).toBeVisible();
  expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(2);
});

test('mobile 320px : parcours responsive et accès aux preuves sans débordement global', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  for (const url of [
    '/',
    '/logiciels',
    '/outils/comparateur',
    '/guides/logiciel-facturation-electronique-gratuit',
    '/logiciels/axonaut',
    '/facturation-electronique/libraire-papetier',
    '/outils/quiz',
    '/outils/coach',
  ]) {
    await page.goto(url);
    await hydrater(page);
    await sansDebordement(page);
  }
  await page.goto('/guides/logiciel-facturation-electronique-gratuit');
  await expect(page.locator('.comparaison-gratuit-cartes')).toBeVisible();
  await expect(page.locator('.comparaison-gratuit-table')).toBeHidden();
  await expect(
    page.locator('.comparaison-gratuit-cartes').getByText('E-reporting', { exact: true }).first(),
  ).toBeVisible();
  await page.goto('/outils/comparateur');
  await hydrater(page);
  await expect(page.locator('.comparaison-apercu').first()).toBeVisible();
  const region = page.locator('.comparaison-scroll');
  expect(await region.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
});

test('fiches logiciel : tarif et action de comparaison au premier écran', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/logiciels/axonaut');
  const bloc = page.getByRole('region', { name: "L'essentiel avant de choisir" });
  await expect(page.locator('#decision-outil')).toBeInViewport();
  await expect(bloc.getByText('Abonnement relevé sur 12 mois')).toBeVisible();
  await expect(bloc.getByRole('link', { name: 'Détail des tarifs' })).toHaveAttribute(
    'href',
    '#tarifs',
  );
  await expect(
    page.locator('.fiche-decision').getByRole('link', { name: "Comparer avec d'autres logiciels" }),
  ).toBeVisible();
});

test('quiz : progression réelle et résultat invalidé après modification', async ({ page }) => {
  await page.route('**/api/mesure', (route) => route.fulfill({ status: 204 }));
  await page.goto('/outils/quiz');
  await hydrater(page);
  const progression = page.getByRole('progressbar', { name: 'Questions personnalisées' });
  await expect(progression).toHaveAttribute('value', '0');
  await page.getByLabel('1. Votre métier').fill('Plombier');
  await page.getByLabel('2. Votre statut').selectOption('micro');
  await expect(progression).toHaveAttribute('value', '2');
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await expect(page.getByRole('heading', { name: 'Notre recommandation' })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Comparer les solutions retenues' })).toBeVisible();
  await page.getByLabel('3. Factures émises par mois').selectOption('plus-50');
  await expect(progression).toHaveAttribute('value', '3');
  await expect(page.getByRole('heading', { name: 'Notre recommandation' })).toHaveCount(0);
});

test('navigation et catalogue restent utilisables sans JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 375, height: 812 },
  });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Explorer tous les métiers' })).toBeVisible();
  await page.goto('/logiciels');
  expect(await page.locator('[data-catalogue]:visible').count()).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: 'Axonaut', exact: true })).toBeVisible();
  await sansDebordement(page);
  await ctx.close();
});

test('quiz mobile : étapes guidées, validation du statut et retour sans perte de réponses', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route('**/api/mesure', (route) => route.fulfill({ status: 204 }));
  await page.goto('/outils/quiz');
  await hydrater(page);
  await expect(page.locator('#quiz-profil')).toBeVisible();
  await expect(page.locator('#quiz-besoins')).toBeHidden();
  await expect(page.locator('#quiz-fonctions')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Voir ma recommandation' })).toBeHidden();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByLabel('2. Votre statut')).toBeFocused();
  await page.getByLabel('1. Votre métier').fill('Plombier');
  await page.getByLabel('2. Votre statut').selectOption('micro');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#quiz-besoins-titre')).toBeFocused();
  await expect(page.locator('#quiz-profil')).toBeHidden();
  await page
    .getByRole('group', { name: /besoin d'un compte professionnel/ })
    .getByLabel('Non')
    .check();
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByLabel('1. Votre métier')).toHaveValue('Plombier');
  await expect(page.getByLabel('2. Votre statut')).toHaveValue('micro');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#quiz-fonctions-titre')).toBeFocused();
  await expect(page.getByRole('button', { name: 'Voir ma recommandation' })).toBeVisible();
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await expect(page.getByRole('heading', { name: 'Notre recommandation' })).toBeFocused();
  await page.getByRole('button', { name: 'Afficher toutes les questions' }).click();
  await expect(page.locator('#quiz-profil')).toBeVisible();
  await expect(page.locator('#quiz-besoins')).toBeVisible();
  await expect(page.locator('#quiz-fonctions')).toBeVisible();
  await sansDebordement(page);
});
