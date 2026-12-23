# Suivi du chantier en cours

Mis à jour le 2026-12-23.

- **Objectif** : lever les « Coût non déterminé » des scénarios des 3 pages pilotes (TODO.md n° 40).
- **Contraintes** : une offre n'est retenue que si l'éditeur dit qu'elle inclut la fonction ; source datée dans `sources[]` ; aucun montant non concordant publié.
- **Branche** : `ccr-bffbe444-omqawg`, repartie de `main` (d106ea7).
- **Fichiers modifiés** : `src/content/outils/indy.json` (offre_minimale acomptes = gratuite, export_comptable = Plus), `TODO.md`.
- **Résultat** : 8 cases non déterminées, 2 levées (Indy acomptes 0 €, Indy export 108 € HT). Restent 6 : Abby export, Indy application, Pennylane devis/application/export, Qonto export.
- **Blocages** : domaines des éditeurs hors liste d'accès réseau (seuls des extraits indexés sont lisibles) ; sources contradictoires pour les 6 cases restantes ; parcours avec captures impossibles sans comptes.
- **Prochaine action** : consulter directement abby.fr/tarifs, pennylane.com/fr/tarifs, qonto.com/fr/pricing et la grille Indy pour l'application mobile.
