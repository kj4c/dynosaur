# Dynosaur

Local-first garment folder viewer. Design files live in `~/Dynosaur/garments/`, not in this repo.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard creates `~/Dynosaur/garments/sample-hoodie` if the vault is missing. Use **+ New Garment** to add another folder. Click a garment card to open its detail page.

The app watches each garment `exports/` folder. Drop a finished transparent PNG there, or onto the Exports tab; the previous current image is copied into `history/` and `meta.json` is updated.

On a garment page, status, fabric, and print dropdowns save to `meta.json`. The Exports tab shows the latest PNG with shirt-color backdrops and a Before/After slider against any archived history version. Version history sits in a right sidebar, with a 1-line note per version. The Colorways tab previews the latest export on real blank photos for Boxy fit, Cotton tee, and Snow washed oversized, using Chest / Center on the front and Back on the back, plus optional ink tints. You can resize the print, drag or slide it up, down, left, and right, and click a mockup to open it full screen. Blank photos are read from `~/Developer/dynosaur_blanks` or `DYNOSAUR_BLANKS_ROOT`. Saved colorway favorites persist the blank, placement, ink, print size, and position in `meta.json`. The Inspo tab accepts dragged Pinterest images or screenshots. You can mark them up with a pen, expand one image, or open Full screen to see every inspo image at once. Notes and **Select for AI** are saved in `meta.json`.

## Folder information
~/Dynosaur/garments/<slug>/
├── raw/          # Master source files (.psd, .procreate backups) — never touched by the app
├── exports/      # Latest transparent PNGs dropped from Photoshop/Procreate for viewing
├── history/      # Older archived exports so Before/After sliders and timelines work
├── inspo/        # Saved Pinterest screenshots/references for this specific piece
└── meta.json     # The binder's index: status, fabric/print tags, notes, selected inspo, colorway presets, chat

## Checks

```bash
npm run typecheck
npm run lint
npm test
```
