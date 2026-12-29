# Dynosaur agent notes

## Tech stack

- Next.js App Router + React + TypeScript
- Tailwind CSS
- Node.js filesystem vault (no cloud database)
- Zod for `meta.json` validation
- Chokidar v6 for `exports/` watching
- Vitest for unit tests

Out of scope until later slices: AI chat, Before/After slider, colorway matrix.

## Commands

```bash
npm run typecheck
npm run lint
npm test
npm run dev
```

## Vault path rules

- Vault root: `~/Dynosaur/garments/<slug>/`
- Override with `DYNOSAUR_VAULT_ROOT` for tests or local experiments
- Each garment folder contains `raw/`, `exports/`, `history/`, `inspo/`, and `meta.json`
- Never modify, move, or delete files inside `raw/`
- If the vault or `sample-hoodie` folder is missing, the vault reader creates `~/Dynosaur/garments/sample-hoodie` with a README and default `meta.json`
- `createGarment(name)` adds a new slug folder without overwriting existing files
- The exports watcher archives the previous current PNG into `history/` and updates `meta.json` atomically
- Keep artwork outside this git repo

## Verification steps

1. Run `npm run typecheck`, `npm run lint`, and `npm test`.
2. Confirm unit tests cover `meta.json` validation, missing-vault initialization, garment creation, PNG ingest, and corrupt export rejection.
3. Run `npm run dev` and open the dashboard.
4. Confirm `~/Dynosaur/garments/sample-hoodie` exists with `raw/`, `exports/`, `history/`, `inspo/`, `README.md`, and `meta.json`.
5. Confirm the dashboard lists garment folders with status and tags, and that **+ New Garment** creates a new vault folder.
6. Drop a valid PNG into a garment `exports/` folder and confirm the previous current image is copied into `history/` with `meta.json` updated.
7. Confirm later-slice features (chat, comparison slider, colorway matrix) are still absent.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
