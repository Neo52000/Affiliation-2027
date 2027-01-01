# EFACTUREGUIDE AUTOPILOT 2027

- Catalogue indépendant : `/logiciels`, comparatifs : `/comparatif`, registre exhaustif : `/plateformes-agreees`. Une fiche ne constitue pas un test. Les données inconnues ne sont jamais estimées.
- Acquisition V2 : `/outils/comparateur` (2 à 4 logiciels), guide gratuit dynamique et calculateur `/guides/prix-facturation-electronique`. La structure `offre_gratuite.couverture_pa` distingue inclus, annoncé, partiel, non inclus et preuve absente. Une fonction générale ou l’immatriculation ne prouve jamais la gratuité d’un flux. En présence de sources contradictoires (ex. Pennylane), suspendre la mention gratuite en attendant une confirmation.
- Traffic Engine V3 : /outils/flux, guides caisse, associations et SCI, /ressources et exports /donnees/offres-pa.csv et .json. Le simulateur ne qualifie jamais juridiquement une structure à la place du cabinet.
- Diagnostic gratuit `/outils/coach` : préparation, sélection, budget sur les saisies, plan et checklist téléchargeables. Aucun paiement ni inscription nécessaire. Un kit premium et son paiement/livraison devront faire l'objet d'une activation distincte.
- `/admin` : authentification GitHub existante. Rapport de veille, suivi partenaires et relevés privés dans Netlify Blobs ; aucun identifiant ni montant réel dans le dépôt.
- Netlify `autopilot-daily` : 05:15 UTC chaque jour (06:15 hiver, 07:15 été). Registre et six sources tournantes. Le bouton **Contrôler maintenant** est limité à un passage par heure. Une empreinte différente appelle une relecture, pas la publication automatique d'un tarif. Les fiches officielles PDF sont contrôlées par empreinte des octets, avec limite de taille ; les changements de métadonnées peuvent également déclencher une relecture.
- GitHub Actions `Autopilot — registre DGFiP` : 04:17 UTC. L'import de deux fichiers officiels détecte aussi les entrées disparues ; une immatriculation comparée non retrouvée bloque l'écriture. En cas de changement validé, le workflow prépare une PR après pnpm verify et lance le CI. Pas de fusion directe, pas de contournement des permissions. Si la création de PR est refusée, conserver la branche candidate et le constat. Portail DGFiP en maintenance : avertissement sans écriture, puis échec si le dernier relevé publié a plus de 30 jours.
- La supervision IA quotidienne complète le moteur déterministe. Aucun appel à un LLM payant n'est nécessaire au site.

## Connecteurs facultatifs

Ne configurer les variables que dans le contexte Production / Functions de Netlify, avec les accès déjà autorisés. Sans identifiants, le connecteur reste non configuré et ne fait aucun appel authentifié.

| Connecteur     | Variables                                                                                                         | Précondition                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Search Console | `AUTOPILOT_GSC_PROPERTY`, `AUTOPILOT_GSC_CLIENT_ID`, `AUTOPILOT_GSC_CLIENT_SECRET`, `AUTOPILOT_GSC_REFRESH_TOKEN` | Propriété vérifiée et OAuth webmasters.readonly |
| Awin           | `AUTOPILOT_AWIN_PUBLISHER_ID`, `AUTOPILOT_AWIN_TOKEN`                                                             | Accès éditeur en lecture                        |

Les actions éditoriales utilisent une liste fermée de codes de boutons ; la simulation de flux ne transmet aucune réponse fiscale. L’export privé du bilan CSV porte sur les événements disponibles dans les 30 jours demandés, et non des visiteurs uniques.

Les événements de comparaison ne contiennent que le type, le slug réservé « aucun » et l’emplacement ; les clics éditeur sont agrégés par emplacement et logiciel. Ne pas les assimiler à une audience unique ni à une vente. Une piste de priorité « recherche » (parrainage réservé à des clients payants, par exemple) n’est pas une candidature automatique.

Les chiffres du Revenue Tracker sont des relevés mensuels saisis ou récupérés d'Awin. Ne jamais additionner deux sources pour la même commission ; les clics ne sont pas des ventes. Le suivi partenaire ne publie jamais de lien rémunéré. Activer une URL réellement attribuée uniquement après accord reçu. Aucune candidature, dépense ou modification de compte automatique.

Documentation : [Search Console](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), [API Awin](https://help.awin.com/apidocs/api-authentication).

## Contrôles

```sh
pnpm verify
python3 -m unittest discover -s scripts -p test_sync_registre.py
pnpm test:e2e
python3 scripts/sync-registre.py --report /tmp/registre.json
```

Respecter les quotas existants. Avant fusion, vérifier CI, preview, production, routes historiques et HTTP 401 sans jeton sur l'API privée.
