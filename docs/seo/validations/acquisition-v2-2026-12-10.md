# Validation éditoriale — Acquisition V2 — 10 décembre 2026

## Contrôles de contenu

- Conservation des slugs du guide gratuit et des 100 métiers. Nouvelles routes : /logiciels/dext, /outils/comparateur et /guides/prix-facturation-electronique.
- 19 fiches, 13 offres avec gratuité documentée ou conditionnelle. Le tableau provient du catalogue lors de la génération.
- Preuves explicites par flux de PA, date de relevé et source de l'éditeur. B2Brouter Basic : pas de désignation de PA France ni d'e-reporting. Indy et Tiime : disponibilité de l'e-reporting à confirmer selon l'annonce ; Qonto : bêta B2B transfrontalière. macompta.fr : émission annoncée. Dext : cinq ventes par an et réception illimitée. Pennylane : retrait de la mention gratuite devant des sources éditeur incompatibles.
- Aucun essai réel ni revenu revendiqué. Sources DGFiP et éditeur distinctes ; aucun prix supposé, classement affilié ou promesse de conformité. Aucun paiement ou programme externe activé.
- Parcours sans JavaScript : le comparateur initial et le guide des offres restent lisibles. La modification de sélection et le calcul de budget nécessitent JavaScript. Paramètres bornés aux slugs connus dans l'URL.
- Le calcul distingue les coûts de l'année 1 des récurrents ; l'exemple est fictif et l'utilisateur choisit HT ou TTC. Aucune saisie du budget ne quitte le navigateur.

## Validation technique exigée avant mise en ligne

Les commandes pnpm verify, tests du synchroniseur DGFiP et tests Playwright font partie des contrôles de la PR. En plus du référencement et des liens internes, vérifier la lisibilité mobile, l'hydratation, la confidentialité des événements, l'affichage de prix datés et la conservation des URLs antérieures. Vérifier la preview Netlify, puis les nouvelles routes et API privée en production après fusion autorisée.

Suivi après publication : utiliser les événements du Conversion Engine et, si le connecteur Search Console est configuré, les impressions/CTR/positions réelles. Sans données, noter explicitement « non mesuré ». Relire les changements tarifaires détectés par Watchtower avant modification des preuves ; ne jamais changer une valeur inconnue en affirmation à partir d'une empreinte seule.

## Résultats locaux avant envoi de la PR

Le 10 décembre 2026 : pnpm verify réussi (0 erreur TypeScript, lint et formatage, 43 fichiers de tests, 495 tests unitaires réussis et un ignoré, génération de 205 pages dont 195 indexables, 8 302 liens internes contrôlés, 243 scripts inline autorisés par empreinte CSP, aucune alerte de rédaction ou de gabarit). Les trois tests Python du synchroniseur DGFiP réussissent. Les 4 nouveaux scénarios navigateur sont inclus dans le CI ; ne pas les considérer comme exécutés localement.
