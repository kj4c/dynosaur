# Dynosaur

Local-first garment folder viewer. Design files live in `~/Dynosaur/garments/`, not in this repo.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard creates `~/Dynosaur/garments/sample-hoodie` if the vault is missing. Use **+ New Garment** to add another folder.

The app watches each garment `exports/` folder. Drop a finished transparent PNG there; the previous current image is copied into `history/` and `meta.json` is updated.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```
