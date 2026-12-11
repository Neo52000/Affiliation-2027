# Brief Traffic Engine V3 — 10 décembre 2026

## Objectif

Attirer des visiteurs qui disposent d'un problème concret de mise en conformité, puis les orienter vers des outils adaptés et vers les offres documentées. Mesurer l'intérêt pour ces ressources avant de présenter un dossier partenaire, sans assimiler les clics aux ventes. Aucun coût logiciel supplémentaire ni candidature externe.

## Contenus et outils

- Caisse, restauration et commerce : vérifier l'existant, distinguer les données B2B et B2C, clôture fictive chiffrée, sept critères pour demander une preuve à l'éditeur.
- Associations : qualifier au préalable l'assujettissement ; le seuil de recettes accessoires de 2026 n'est pas le seul critère. Ne pas répéter ce montant pour 2027 sans nouvelle source.
- SCI : cas indicatifs DGFiP d'octobre 2026 ; distinguer assujettissement et exonération des loyers. Ne pas conseiller fiscalement un cas individuel.
- Simulateur des flux : structure établie en France, TPE/PME ; ne traiter que des cas confirmés et une vente. Réception indépendante, émission, reporting de transaction, reporting de paiement. Ne pas trancher territorialité internationale, Chorus Pro, statut fiscal, achats, ou exonération inconnue.
- Ressources : CSV UTF-8 (délimiteur ;), JSON versionné, mêmes sources et mêmes états que le catalogue. Aucun prix non relevé, aucune donnée privée, aucune affiliation dans les fichiers. Pas d'export de données de visiteurs.

## Parcours et qualité

Liens accueil, guides, familles, fiches commerce/restauration, registre PA, pied de page et llms.txt. Conserver toutes les URL antérieures. Limiter les nouveaux événements à des codes éditoriaux autorisés, pas d'identifiants, cookies, referrer, paramètres de campagne ou saisies. Mesurer une action, pas les utilisateurs, sessions, achats ni les conversions. Export privé CSV des totaux observés sur la fenêtre demandée ; aucune diffusion automatique. Toute donnée manquante reste inconnue ou signalée indisponible.

Veille : ajouter fiches DGFiP PDF, dont les empreintes binaires sont calculées sous limite de taille. Différence = relecture obligatoire, pas de mise à jour juridique automatique.

Avant fusion : pnpm verify, tests Python, CI Playwright, preview et vérification production.
