# Audit path traversal (CWE-22, CWE-23, CWE-36) du 19/12/2026

Dépôt : `affiliation-2027` (Astro, pnpm). Mission PATH TRAVERSAL SHIELD, étendue depuis ma-papeterie-v1, ma-papeterie-v3 et Ultron27. Audit statique, budget 0 €, outils open source (Semgrep 1.190.0, `--metrics=off`).

## Verdict

Aucune traversée de chemin exploitable confirmée. Chaque chemin de fichier ou clé Storage est construit côté serveur (constante, valeur lue en base, nom assaini, liste fermée) ou saisi par un opérateur local.

Périmètre scanné : `src/`.

## Cartographie des entrées

| Point d'entrée           | Source du chemin                                                   | Contrôle   | Verdict   |
| ------------------------ | ------------------------------------------------------------------ | ---------- | --------- |
| `src/` (pages, API, lib) | aucune construction de chemin depuis une entrée de requête relevée | sans objet | 0 constat |

## Prévention ajoutée

- `.semgrep/path-traversal.yml` : deux règles en mode taint, bloquantes.
  - `request-input-to-filesystem-path` : entrée de requête vers `fs.*`, `path.join`, `path.resolve`.
  - `request-input-to-storage-object-key` : entrée de requête vers une clé Supabase Storage (`upload`, `download`, `remove`, `createSignedUrl`, `getPublicUrl`…).
  - `import.meta.url` n'est pas une source (référence au module lui-même).
- `.semgrep/tests/path-traversal.ts` : fixture volontairement vulnérable (`ruleid`) et cas sûrs (`ok`). Exclue d'ESLint et de Prettier, pour garder les annotations ligne pour ligne.
- `.github/workflows/ci.yml`, job `semgrep` (conteneur `semgrep/semgrep`, sans dépendance au build) :
  1. `p/secrets` sur `src/` (bloquant) ;
  2. `semgrep --test` des règles maison (bloquant) ;
  3. scan path traversal sur `src/` (bloquant).

## Exceptions annotées (`nosemgrep`)

Aucune.

## Vérifications exécutées

| Commande                                                                                             | Résultat                |
| ---------------------------------------------------------------------------------------------------- | ----------------------- |
| `semgrep --test --metrics=off --config .semgrep/path-traversal.yml .semgrep/tests/path-traversal.ts` | 2/2 tests passés        |
| `semgrep scan --metrics=off --config=.semgrep/path-traversal.yml --error `src/``                     | 0 constat (54 fichiers) |
| Chargement YAML de `.github/workflows/ci.yml`                                                        | OK                      |
| `prettier --check` des fichiers modifiés (Prettier 3.8.1 global)                                     | OK                      |

## Risques résiduels propres au dépôt

- Aucun propre au dépôt relevé.
- Le contrôle Prettier local n'a pu tourner qu'avec une configuration équivalente (sans `prettier-plugin-astro`, absent de l'environnement d'audit). La CI fait foi.

## Limites et risques résiduels

- `p/secrets` (registre semgrep.dev) n'est pas joignable depuis l'environnement d'audit (proxy, 403) : l'étape n'est vérifiée qu'en CI.
- Règles maison par motifs : elles couvrent les sources de requête connues (URL, paramètres, corps, formulaire). Une source nouvelle ou indirecte peut leur échapper. Elles ne remplacent ni la revue ni les policies Storage.
- Aucun test dynamique contre un environnement de production : audit statique et revue de code seulement.
- Aucune conclusion « application sécurisée » : ce rapport énumère ce qui est prouvé (0 constat, fixtures au vert) et ce qui ne l'est pas.
