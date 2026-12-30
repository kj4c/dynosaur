# Dynosaur agent notes

## Tech stack

- Next.js App Router + React + TypeScript
- Tailwind CSS
- Node.js filesystem vault (no cloud database)
- Zod for `meta.json` validation
- Chokidar v6 for `exports/` watching
- Vitest for unit tests

Out of scope until later slices: AI chat.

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
- Image API routes may serve files only from `inspo/`, `exports/`, and `history/` after filename validation
- Inspo notes and **Select for AI** persist in `meta.json`
- Dropped inspo images and export PNGs are written only into `inspo/` or `exports/`
- Inspo pen markup persists beside the original image in `inspo/.annotations/`
- Garment status, fabric, print, and per-version notes persist in `meta.json`
- The detail page lists current plus every archived history version, so older exports can be viewed and compared
- Colorway presets/favorites persist in `meta.json`, including print size and position. Older `colorways` string arrays still parse.
- The Colorways tab previews the latest `exports/` PNG on blank photos from `~/Developer/dynosaur_blanks` (override with `DYNOSAUR_BLANKS_ROOT`). It never writes into `raw/` or the blanks folder.
- Keep artwork outside this git repo

## Verification steps

1. Run `npm run typecheck`, `npm run lint`, and `npm test`.
2. Confirm unit tests cover `meta.json` validation, missing-vault initialization, garment creation, PNG ingest, image path safety, inspo persistence, garment fields, version notes, the full history timeline, dropped images, inspo markup, colorway preset persistence, and blank mockup path safety.
3. Run `npm run dev` and open the dashboard.
4. Confirm `~/Dynosaur/garments/sample-hoodie` exists with `raw/`, `exports/`, `history/`, `inspo/`, `README.md`, and `meta.json`.
5. Confirm dashboard cards link to `/garments/[slug]`.
6. Open a garment with inspo images, confirm they load, toggle **Select for AI**, refresh, and confirm `meta.json` kept the selection. Drop an image onto Inspo, expand one image, use the pen, and open Full screen.
7. On a garment detail page, change status/fabric/print, add a note on the current version and an older history version, then view and compare a version older than the immediate previous export.
8. Open the Colorways tab, switch blank style, placement, and ink tint, resize and move the print, open a mockup full screen, save a favorite, refresh, and confirm `meta.json` kept the preset, size, and position. Confirm a garment with no export shows the empty Colorways state. The preview should use the real front/back blank photos.
9. Confirm later-slice features (chat) are still absent.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Multi-Agent & Parallel Execution Rules

When working in parallel or delegating to subagents:
- **Never edit the same files concurrently.** Assign disjoint file ownership before starting (e.g., Agent A owns `app/garments/**`, Agent B owns `lib/vault/**` and `tests/**`).
- **Use Git worktrees for parallel branches** whenever two agents modify code at the same time. Merge one slice at a time and re-run verification after merging.
- **Delegate heavy or read-only checks to subagents** in `.cursor/agents/` instead of bloating the main context window:
  - `vault-auditor` (read-only): audits diffs for `raw/` mutations, path-traversal risks, and schema drift.
  - `verifier` (test runner): runs `typecheck`, `lint`, and `test`, and summarizes failures cleanly.
- **Hard Boundaries (All Agents):**
  - Never modify, move, or delete files inside `~/Dynosaur/garments/<slug>/raw/`.
  - Do not change `meta.json` schema fields without updating `lib/vault/schema.ts` and its unit tests first.
  - Stop and update `PROGRESS.md` when a slice passes all checks.

if you are reaching context limit tell me and don't continue writing ask me to start a new chat