# Progress

## Colorway Matrix with Tapstitch-style blanks

Status: complete

The garment detail Colorways tab now composites the latest `exports/` PNG onto real blank photos for three styles:

- Boxy fit: white, black, navy
- Cotton tee: white, apricot, navy
- Snow washed oversized: black, red

Chest and Center use the front photo. Back uses the back photo. The print can be resized, dragged, or slid left, right, up, and down, and a mockup can be opened full screen. Saved favorites persist in `meta.json`, including the blank style, print size, and position. Older colorway string arrays still parse.

Blank photos are read from `~/Developer/dynosaur_blanks` and can be overridden with `DYNOSAUR_BLANKS_ROOT`. The app does not write to that folder or to `raw/`.

Opening a garment also ingests any new PNG already sitting in `exports/` if the watcher missed it.

### Checks

- `npm run typecheck` passed
- `npm run lint` passed
- `npm test` passed: 10 files, 40 tests
- Vault auditor: PASS
- Browser: keith mockups, placement, tint, print size, left/right, up/down, full screen, save/refresh including size and position, sample-hoodie empty state, newest.png ingest

### Edge cases

- Opaque export PNGs get a preview-only background knockout so they sit on the shirt.
- Missing exports show the empty Colorways state.
- Invalid blank style/color/view requests return 404.
- A fourth blanks folder, `oversized_boxy_hoodie`, is on disk and is not wired yet.
- A dropped export is picked up on the next garment page load even if the live watcher skipped it.
