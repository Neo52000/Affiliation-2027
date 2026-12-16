# Kit de test réel des logiciels

Ce kit permet de faire passer à chaque logiciel le protocole affiché sur `/methode`, puis de
publier les résultats sans saisie à la main dans les fiches. Comptez environ 1 h 30 par logiciel
(19 logiciels, 4 à 5 demi-journées). La réponse du support arrive plus tard.

**Les tests sont faits par une personne, jamais générés.** Une ligne de la grille n'est remplie
qu'après le test réel du logiciel.

| Fichier                                     | Rôle                                                         |
| ------------------------------------------- | ------------------------------------------------------------ |
| `grille-tests.csv`                          | Une ligne par logiciel, à remplir pendant le test            |
| `facture-test-generique.pdf`                | Factur-X EN 16931 avec un acheteur générique (démonstration) |
| `../../scripts/kit-test/generer-facturx.py` | Génère la Factur-X avec votre entreprise comme acheteur      |
| `../../scripts/import-tests.ts`             | Importe la grille dans les fiches (`pnpm tests:import`)      |

---

## 1. Préparer une fois (1 h)

1. **Adresse e-mail dédiée** : un alias du type `tests@votre-domaine`, pour garder les relances
   commerciales hors de votre boîte principale.
2. **Règle absolue sur la réception des factures** : ne jamais désigner un logiciel testé comme
   plateforme de réception de votre SIREN dans l'annuaire national. Si l'inscription propose
   « recevoir mes factures ici », « activer ma réception » ou « me déclarer dans l'annuaire »,
   **refuser**. Sinon, les factures de vos fournisseurs arriveraient sur un compte de test.
3. **Facture Factur-X personnalisée** (votre entreprise comme acheteur, sinon l'import peut être
   refusé) :

   ```bash
   python3 -m venv .venv-facturx && .venv-facturx/bin/pip install factur-x reportlab
   .venv-facturx/bin/python scripts/kit-test/generer-facturx.py \
     --acheteur-nom "Votre société" --acheteur-siren 123456789 --acheteur-tva FR00123456789 \
     --acheteur-adresse "Adresse" --acheteur-cp 00000 --acheteur-ville Ville \
     --sortie facture-test.pdf
   ```

   La facture : 4 cartons de ramettes à 22,50 € et une prestation à 150 € = **240,00 € HT,
   48,00 € de TVA, 288,00 € TTC**. Le fournisseur est fictif (SIREN 000000000). Le XML est validé
   par le schéma XSD Factur-X, mais pas par les règles métier EN 16931 (schematron). Si un
   logiciel signale une erreur, notez-la dans `observations`.

4. **Facture fictive à émettre** (la même partout) : client « Client Test SARL », 2 lignes
   (« Conseil, 2 h à 60 € HT », « Frais de déplacement, 1 × 25 € HT »), TVA 20 %, paiement à
   30 jours.
5. **Matériel** : un chronomètre et un enregistreur d'écran (OBS, Loom). Les enregistrements
   fourniront les captures des fiches (TODO n° 17).
6. **Grille** : ouvrir `grille-tests.csv` dans Excel ou LibreOffice, séparateur « ; », encodage
   UTF-8, et l'enregistrer au même format.

## 2. Ordre conseillé

| Vague                                             | Logiciels                                                                                            | Pourquoi                                           |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 1. Offre gratuite, inscription rapide             | Abby, Indy, Tiime, jefacture.com, VosFactures, Super PDP, B2Brouter, Kolecto, Dext Facturation, Odoo | Rapides, ils lancent le rythme                     |
| 2. Logiciels de gestion et de comptabilité, essai | Axonaut, Sellsy, Pennylane, Sage Active, Cegid / EBP, macompta.fr                                    | Essai parfois soumis à un rendez-vous commercial   |
| 3. Usage réel ou néobanques                       | Dougs Facturation (déjà utilisé : partir de votre usage réel), Qonto, Shine                          | Qonto et Shine vérifient l'identité des dirigeants |

Si l'inscription exige l'ouverture d'un compte bancaire ou un rendez-vous commercial que vous ne
voulez pas, laissez la ligne vide : la fiche garde « Test à venir ».

## 3. Déroulé pour chaque logiciel (environ 1 h 30)

| #   | Étape du protocole                                                                               | Colonnes à remplir                                                      |
| --- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| 1   | Lancer le chronomètre, créer le compte et paramétrer l'entreprise (SIRET, TVA, mentions légales) | `date_test`, `testeur`, `essai_sans_carte`                              |
| 2   | Émettre la facture fictive et arrêter le chronomètre                                             | `duree_premiere_facture_min` (vide si la facture n'a pas pu être émise) |
| 3   | Importer `facture-test.pdf` comme facture reçue                                                  | `import_facturx` : `oui`, `partiel` ou `non`                            |
| 4   | Exporter la comptabilité (FEC ou CSV) et chercher l'accès pour l'expert-comptable                | `export_comptable`, `lien_expert_comptable`                             |
| 5   | Envoyer au support la question type (§ 4) et noter l'heure d'envoi                               | plus tard : `support_delai_h`, `support_reponse_utile`                  |
| 6   | Noter le prix affiché et, s'il y a un prélèvement, son montant                                   | `prix_affiche_ht_mois`, `prix_premier_prelevement_ht`                   |
| —   | Confirmer les fonctions encore « À vérifier » (§ 5)                                              | colonnes de fonctions : `oui`, `non` ou vide                            |
| —   | Fermer le compte ou le laisser expirer                                                           | —                                                                       |

**Règles de saisie**

- Dates au format `AAAA-MM-JJ`. Nombres avec une virgule ou un point.
- `oui` ou `non` seulement après l'avoir constaté dans le logiciel. Case vide = non vérifié :
  la fiche garde « À vérifier ».
- Les fonctions s'écrivent dans les colonnes `emission`, `reception`, `e_reporting`,
  `compte_pro`, `compta`, `devis`, `acomptes`, `app_mobile`, `export_comptable` et
  `lien_expert_comptable`.
- `observations` : faits constatés, séparés par `|`. Exemple :
  `Relances automatiques incluses | Export FEC en un clic`. Pas d'avis non vérifiable.

## 4. Question type au support

Envoyez-la à tous les supports **le même jour**, par le canal proposé dans le logiciel (chat,
formulaire ou e-mail) :

> Bonjour, je teste votre logiciel pour mon entreprise. Lorsqu'un client me demande une
> facture d'acompte de 30 % puis la facture de solde, comment l'émettre au format électronique
> à partir de septembre 2026, et la facture de solde reprend-elle automatiquement l'acompte
> déjà versé ? Merci.

- `support_delai_h` : heures entre l'envoi et la première réponse humaine (une réponse
  automatique ne compte pas). Au-delà de 5 jours ouvrés sans réponse, inscrire `120`.
- `support_reponse_utile` : `oui` si la réponse traite l'acompte **et** le solde, sinon `non`.

## 5. « À vérifier » à confirmer pendant le test

| Logiciel          | Fonctions encore « À vérifier » sur la fiche                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Abby              | —                                                                                                     |
| Axonaut           | compta, app_mobile                                                                                    |
| B2Brouter         | compte_pro, compta, devis, acomptes, app_mobile, export_comptable, lien_expert_comptable              |
| Cegid / EBP       | compte_pro, compta, devis, acomptes, app_mobile, export_comptable, lien_expert_comptable              |
| Dext Facturation  | e_reporting, compte_pro, compta, devis, acomptes, app_mobile, export_comptable, lien_expert_comptable |
| Dougs Facturation | compte_pro, compta, acomptes, export_comptable, lien_expert_comptable                                 |
| Indy              | e_reporting, lien_expert_comptable                                                                    |
| jefacture.com     | compte_pro, compta, devis, acomptes, app_mobile, export_comptable                                     |
| Kolecto           | compte_pro, compta, devis, acomptes                                                                   |
| macompta.fr       | emission, e_reporting, compte_pro, acomptes, app_mobile, export_comptable, lien_expert_comptable      |
| Odoo              | compte_pro, acomptes, app_mobile, export_comptable, lien_expert_comptable                             |
| Pennylane         | app_mobile                                                                                            |
| Qonto             | e_reporting, compta                                                                                   |
| Sage Active       | compte_pro, acomptes, app_mobile, export_comptable, lien_expert_comptable                             |
| Sellsy            | compte_pro, compta, acomptes, app_mobile, export_comptable                                            |
| Shine             | compta, app_mobile                                                                                    |
| Super PDP         | compte_pro, compta, devis, acomptes, app_mobile, export_comptable, lien_expert_comptable              |
| Tiime             | e_reporting                                                                                           |
| VosFactures       | compte_pro, compta, devis, acomptes, app_mobile, export_comptable                                     |

Relevé du 2026-12-16. Une fonction déjà renseignée sur la fiche peut aussi être corrigée par le
test : la valeur saisie dans la grille l'emporte.

## 6. Barème des notes (facultatif)

Les 6 notes sur 10 sont toutes remplies ou toutes vides. Si elles sont vides, la fiche passe en
« Testé » sans note. Si elles sont remplies, la note finale est calculée avec la pondération de
`/methode` : conformité 25 %, prix 20 %, simplicité 20 %, fonctionnalités 20 %, support 10 %,
pérennité 5 %. Pour que deux testeurs notent pareil :

| Critère                       | Barème                                                                                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `note_conformite`             | 10 si émission, réception et e-reporting sont constatés ; 7 s'il en manque un ; 4 s'il en manque deux ; 0 si ce n'est pas une plateforme agréée                                                  |
| `note_prix`                   | Offre la moins chère couvrant émission et réception, HT par mois : 0 € → 10 ; ≤ 10 € → 9 ; ≤ 20 € → 8 ; ≤ 30 € → 7 ; ≤ 50 € → 5 ; plus → 3. −1 si le premier prélèvement dépasse le prix affiché |
| `note_simplicite`             | Première facture : ≤ 10 min → 10 ; ≤ 15 → 9 ; ≤ 20 → 8 ; ≤ 30 → 7 ; ≤ 45 → 5 ; ≤ 60 → 4 ; plus → 2 ; non émise → 0                                                                               |
| `note_fonctionnalites_metier` | Nombre de fonctions à `oui` sur les 10 (fiche et grille réunies)                                                                                                                                 |
| `note_support`                | Réponse ≤ 4 h → 10 ; ≤ 24 h → 8 ; ≤ 48 h → 6 ; ≤ 5 jours → 4 ; pas de réponse → 0. −3 si la réponse n'est pas utile (minimum 0)                                                                  |
| `note_perennite`              | Éditeur de plus de 10 ans ou adossé à un groupe → 9 ; 5 à 10 ans → 7 ; moins de 5 ans → 5. −2 en cas de procédure collective connue                                                              |

## 7. Publier

```bash
pnpm tests:import            # aperçu : ce qui changera, rien n'est écrit
pnpm tests:import --ecrire   # écrit les fiches, validées par les schémas du site
pnpm test && pnpm build
```

Le script passe chaque logiciel testé en « Testé » sur la fiche outil et sur la fiche de test.
Il recopie la date, le testeur, la durée et les observations, met à jour les fonctions
confirmées et les notes, puis ajoute une source datée. Une ligne sans `date_test` n'est pas
touchée. Le prix payé sur 12 mois sera ajouté par une mise à jour datée, un an après le test.
