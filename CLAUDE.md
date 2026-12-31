# CLAUDE.md

Site Astro statique. Contexte : `README.md`, `PLAN.md`, `MAINTENANCE.md`.

<!-- JARVIS:SKILLS:START -->

## JARVIS — SKILLS WORKFLOW

### Avant

- **Décision importante** (architecture, données, sécurité, coût) : `/grill-me` pour éprouver le plan avant de coder. Déclenchement manuel. Inutile pour une correction simple.
- **Besoin d'une compétence** : `find-skills` pour chercher. Relire la source, la licence et les scripts, puis demander l'accord avant toute installation. Version épinglée par commit, dans `skills-lock.json`.

### Pendant

- **Interface** : `frontend-design` pour une nouvelle page ou une refonte demandée. L'identité en place (couleurs, polices, composants de `src/`) reste prioritaire : la skill l'affine, elle ne la remplace pas.
- **Contenu** : aucune donnée, aucun tarif ni avis inventé. Une source par affirmation chiffrée.

### Après

- `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm format:check`, `pnpm build`. Parcours navigateur : `pnpm test:e2e` (Playwright, déjà en place).

<!-- JARVIS:SKILLS:END -->
