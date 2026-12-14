import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Attend l'hydratation du seul îlot qui contient `element` : son attribut ssr
 * disparaît. On ne réclame pas l'hydratation de toute la page — un îlot
 * client:visible resté hors écran n'a pas à être hydraté, c'est son intérêt.
 */
async function attendreHydratation(page: Page, element: Locator) {
  await expect(page.locator('astro-island[ssr]').filter({ has: element })).toHaveCount(0);
}

test('1. accueil → hub bâtiment → page métier plombier', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('region', { name: 'Trouver votre métier' })
    .getByRole('link', { name: 'Bâtiment' })
    .click();
  // Les points de facturation du hub citent aussi le plombier : on vise la liste des métiers.
  await page
    .getByRole('region', { name: 'Choisir votre métier' })
    .getByRole('link', { name: /plombier/i })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/plombier/i);
  await expect(page.getByRole('heading', { name: 'En bref' })).toBeVisible();
});

test('2. quiz : 5 réponses → 1 recommandation + 2 alternatives', async ({ page }) => {
  await page.goto('/outils/quiz');
  await attendreHydratation(page, page.getByLabel('1. Votre métier'));
  await page.getByLabel('1. Votre métier').fill('Plombier');
  await page.getByLabel('2. Votre statut').selectOption('micro');
  await page.getByLabel('3. Factures émises par mois').selectOption('10-50');
  await page
    .getByRole('group', { name: /compte professionnel/ })
    .getByLabel('Non')
    .check();
  await page
    .getByRole('group', { name: /expert-comptable/ })
    .getByLabel('Non')
    .check();
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await expect(page.getByRole('heading', { name: 'Notre recommandation' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Deux alternatives' })).toBeVisible();
});

test('3. simulateur : TPE assujettie → échéances et check-list', async ({ page }) => {
  await page.goto('/outils/echeance');
  await attendreHydratation(page, page.getByLabel('Taille de votre entreprise'));
  await page.getByLabel('Taille de votre entreprise').selectOption('pme-tpe-micro');
  await page.getByLabel('Votre situation TVA').selectOption('assujetti');
  await page.getByRole('button', { name: 'Voir mes échéances' }).click();
  await expect(page.getByRole('heading', { name: 'Vos échéances', exact: true })).toBeVisible();
  await expect(page.getByText('Émettre vos factures en électronique :')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Votre check-list' })).toBeVisible();
});

test('4. comparatif tiime-vs-qonto : tableau et verdicts', async ({ page }) => {
  await page.goto('/comparatif/tiime-vs-qonto');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tiime ou Qonto');
  await expect(page.getByRole('heading', { name: 'Verdict par profil' })).toBeVisible();
  await expect(page.getByText('Plateforme agréée (registre DGFiP)')).toBeVisible();
});

test('5. vérificateur de facture : mentions manquantes listées avec leur source', async ({
  page,
}) => {
  await page.goto('/outils/verificateur-facture');
  await attendreHydratation(page, page.getByRole('button', { name: 'Vérifier ma facture' }));
  await page.getByRole('button', { name: 'Vérifier ma facture' }).click();
  await expect(
    page.getByRole('heading', { name: /^\d+ mentions? obligatoires? manquantes?$/ }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Source officielle' }).first()).toBeVisible();
});

test('6. fiche outil : « Test à venir » et sources datées', async ({ page }) => {
  await page.goto('/logiciels/tiime');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tiime');
  await expect(page.getByText('Test à venir').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sources' })).toBeVisible();
});

test('quiz : un seul « quiz commencé » et un « quiz terminé » envoyés à la mesure', async ({
  page,
}) => {
  const envois: string[] = [];
  await page.route('**/api/mesure', async (route) => {
    envois.push(route.request().postData() ?? '');
    await route.fulfill({ status: 204 });
  });
  await page.goto('/outils/quiz');
  await attendreHydratation(page, page.getByLabel('1. Votre métier'));
  await page.getByLabel('1. Votre métier').fill('Plombier');
  await page.getByLabel('2. Votre statut').selectOption('micro');
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await expect(page.getByRole('heading', { name: 'Notre recommandation' })).toBeVisible();
  await expect
    .poll(() => envois.map((e) => (JSON.parse(e) as { type: string }).type).sort())
    .toEqual(['quiz_commence', 'quiz_termine']);
});

test.describe('fiche outil sur mobile', () => {
  test.use({ viewport: { width: 393, height: 851 } });

  test('7. le bouton vers l’éditeur est visible dès le premier écran', async ({ page }) => {
    await page.goto('/logiciels/abby');
    const bouton = page.locator('a[data-emplacement="fiche-abby-haut"]');
    await expect(bouton).toBeInViewport();
    await expect(bouton).toHaveAttribute('data-outil', 'abby');
  });

  test('8. sur grand écran, seul le bouton de la colonne d’appui est affiché', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/logiciels/abby');
    await expect(page.locator('a[data-emplacement="fiche-abby-haut"]')).toBeHidden();
    await expect(page.locator('a[data-emplacement="fiche-abby"]')).toBeVisible();
  });
});

test('dossier du quiz imprimable et invalidé à la modification', async ({ page }) => {
  await page.goto('/outils/quiz');
  await attendreHydratation(page, page.locator('#quiz-statut'));
  await page.locator('#quiz-statut').selectOption('micro');
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await page.getByRole('button', { name: 'Préparer mon dossier' }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#dossier')).toBeVisible();
  await expect(page.locator('#dossier')).toContainText('Micro-entreprise');
  await expect(page.locator('#quiz-statut')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.locator('#quiz-statut').selectOption('ei');
  await expect(page.locator('#dossier')).toHaveCount(0);
});

test('simulation gratuite et dossier autonome', async ({ page }) => {
  await page.goto('/outils/quiz');
  await attendreHydratation(page, page.locator('#quiz-statut'));
  await page.locator('#quiz-statut').selectOption('micro');
  await page.getByRole('button', { name: 'Voir ma recommandation' }).click();
  await page.getByRole('button', { name: 'Préparer mon dossier' }).click();
  const attente = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Simuler la commande et télécharger' }).click();
  const fichier = await attente;
  expect(fichier.suggestedFilename()).toBe('Efactureguide-2027.html');
  const contenu = await (await import('node:fs/promises')).readFile(await fichier.path(), 'utf8');
  expect(contenu).toContain('Micro-entreprise');
  expect(contenu).toContain('Préparer la bascule');
  expect(contenu).not.toMatch(/<script|<form|<button/i);
  await expect(page.getByRole('button', { name: 'Télécharger à nouveau' })).toBeVisible();
});
