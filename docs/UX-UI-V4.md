# Expérience V4 · EFACTUREGUIDE

## Objectif

Faciliter une décision documentée pour un indépendant, une TPE, un commerçant ou
une profession libérale. Le site n'est pas un logiciel de facturation : c'est un
guide indépendant orienté vers des actions utiles, sans compte obligatoire.

La qualité se juge sur les parcours, la lisibilité, la fiabilité des données,
l'accessibilité et les conversions réellement observées. Aucune note de
satisfaction ou hausse de conversion ne doit être déclarée avant mesure.

## Audit et changements

| Parcours        | Problème V3                                                                          | Réponse V4                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Accueil         | Accès métier et quiz tardifs, nombreux appels concurrents                            | Recherche immédiate des 100 métiers, deux actions principales et chemin de transition en quatre étapes                                                                         |
| Catalogue       | Cartes peu distinctes, filtrage limité                                               | Statut PA explicite, statut de test, coût annuel sourcé, gratuité conditionnelle, filtres croisés, tri HT sans prix inventé                                                    |
| Comparaison     | Colonne des critères occupait plus de la moitié de la largeur ; défilement difficile | Aperçu de chaque logiciel, matrice de largeur fixe (24 % pour les critères), preuves et limites conservées                                                                     |
| Gratuité        | Dernières colonnes masquées même sur ordinateur                                      | Tableau sur toute la largeur du guide et fiches par offre sur mobile                                                                                                           |
| Fiches métier   | Quelques recommandations seulement étaient en haut de page                           | Synthèse des solutions existantes pour chaque métier, quiz prérempli et comparaison directe                                                                                    |
| Fiches logiciel | Tarifs et limites essentiels éloignés de l'entrée                                    | Synthèse des coûts et conditions avec lien vers la source et les détails, bouton éditeur mobile inchangé                                                                       |
| Quiz            | Formulaire long ; résultats devenus obsolètes après modification                     | Trois cartes côte à côte sur ordinateur, véritable mode pas à pas sur téléphone (avec vue globale possible), indicateur de réponses ajustées et résultat actualisé sur demande |
| Coach           | Profil exemple peu explicite et budget isolé                                         | Plan d'action en trois étapes, préparation calculée, priorité, budget et comparateur depuis le résultat                                                                        |

## Invariants

- Conserver les URL, titres SEO, données, sources, fichiers publics et liens d'affiliation existants.
- Aucun test éditeur, prix, avis, avantage, partenariat ni note fictifs.
- L'immatriculation ne prouve ni la couverture gratuite ni toutes les fonctions.
- Ne pas déduire la confirmation du périmètre de la seule immatriculation dans les explications du quiz.
- Le tri HT et les filtres n'agissent qu'à partir de faits existants ; les montants TTC ou inconnus ne sont pas convertis par hypothèse.
- Les réponses, recherches et sélections restent dans le navigateur. Le comparateur ne partage que des slugs connus ; les compteurs de parcours sont étendus avec neuf codes fixes (jamais le texte recherché ni le choix).
- Pas de dépendance payante ni de modification des automatisations, des conditions d'affiliation ou des règles de confidentialité.

## Critères d'acceptation

Les tests `e2e/experience-v4.spec.ts` et les gardes-fous préexistants vérifient :

- recherche par métier accessible au clavier et lien alternatif sans JavaScript ;
- sélection de deux à quatre logiciels, y compris à travers les filtres ;
- tri des coûts HT et filtre désignation PA/réception reposant sur les preuves ;
- matrice équilibrée à 1366 px, colonnes visibles dans le guide gratuit ;
- absence de débordement de page à 320 px sur les huit pages principales ;
- accès immédiat à la synthèse des fiches et maintien des boutons éditeurs ;
- progression réelle, navigation pas à pas sur téléphone, valeurs conservées au retour, résultat non périmé après modification et comparateur prérempli ;
- conservation de l'indexation, du maillage, des sources et de la CSP.

La disponibilité des comptes d'affiliation et les tests pratiques dans les
logiciels restent des chantiers distincts. Toutes les pages doivent continuer
à l'indiquer honnêtement.
