

---

### 1. The Simple Tech Stack

- **Frontend:** Next.js (or Vite + React) + Tailwind CSS — fast to iterate on with **Claude Code**.
- **Local Backend & File Watcher:** Node.js (v20.19+) with **Chokidar v6**. Use `awaitWriteFinish` (to wait ~2 seconds until large exports or cloud syncs stop writing) and `atomic` (so Photoshop's temp-file-and-rename saves trigger one clean event instead of duplicates).
- **Storage:** Zero cloud database needed to start—just local folders on your laptop plus a `meta.json` (or SQLite) per garment so you can inspect everything with Finder/Explorer.
- **AI Layer:** Anthropic API (or OpenAI/Gemini API). If you do later jump to **Claude Max ($100/mo)** or **Ultra ($200/mo)**, they now include $100–$200/mo in monthly API credits you can use directly inside this app—otherwise start on **Claude Pro ($20/mo)** and spend a few dollars in pay-as-you-go API credits.

---

### 2. Your Folder Layout (Source of Truth)

Keep your actual design files separate from the app code so you never accidentally delete artwork:


```text
~/dynosaur/
└── garments/
    └── boxy-charcoal-hoodie/
        ├── raw/          # .psd or backup .procreate files (untouched by web app)
        ├── exports/      # Drop transparent PNGs from Photoshop or Procreate here
        ├── history/      # Auto-archived old versions (v1.png, v2.png...)
        ├── inspo/        # Saved Pinterest screenshots + links
        └── meta.json     # Notes, fabric/print tags, colorway presets, chat history
```

---

### 3. The 4-Phase Build Roadmap

#### Phase 1: Folder Viewer & Version Watcher (Weekend 1)

- **Goal:** See every garment as a folder card, click in, drop a new PNG into `exports/`, and watch the website automatically archive the old one and show the new version.
- **Features:**
  - Dashboard grid of garment folders (status pill: `Idea` → `Draft` → `Final`).
  - Inside a folder: current PNG preview with a **transparent vs. shirt-color backdrop toggle** (White, Black, Charcoal, Cream, Navy).
  - **Before / After slider** comparing the current export against the previous version in `history/`.
  - A 1-line note box (*"widened chest print 15%"*) saved when a new version lands.

#### Phase 2: Inspo Picker & Colorway Variant Matrix (Week 2)

- **Goal:** Collect references and test color combos before ordering samples.
- **Features:**
  - **Inspo tab:** Drag-and-drop Pinterest screenshots, paste links, and tag what you like (*"rib height"*, *"puff print"*, *"boxy sleeve"*). Add a "Select for AI" checkbox on each card.
  - **Colorway grid:** Upload one transparent graphic PNG and preview it across a matrix of blank shirt colors + artwork tint overrides (plus Front / Back / Sleeve placement toggles).
  - **Material & Print Tagger:** Simple dropdowns per garment (e.g., `450gsm Cotton Fleece` + `Puff Print` / `Screen Print` / `DTG` / `Embroidery`) with a short built-in tip explaining why that combo works.

#### Phase 3: Per-Garment AI Coach (Week 3)

- **Goal:** A chatbot scoped to *one* garment that already sees your images and notes.
- **Features:**
  - Automatically passes the **latest export PNG + previous PNG (if comparing) + selected inspo images +** `meta.json` into the prompt.
  - Three quick-action buttons:
    1. **Critique this change** (legibility, balance, contrast on dark vs. light blanks).
    2. **Suggest 3 colorways / tweaks** based on your selected inspo.
    3. **Draft factory update** (turns your latest change into a short, clear WhatsApp/Alibaba message).

#### Phase 4: Procreate / iPad Convenience & Final Catalog (Week 4)

- **Goal:** Smooth out your day-to-day workflow and lock in finished pieces.
- **Features:**
  - Point Chokidar at a synced **iCloud Drive / Google Drive / Dropbox** folder so exporting a transparent PNG from Procreate on iPad flows straight into `exports/`.
  - **Final Catalog view:** Filters to only `Final` garments with a one-click printable summary sheet (latest artwork, colorways, fabric, print style, measurements from your favorite shirt).

---

### 4. Copy-Paste Starter Prompt for Claude Code

Once you create a blank project folder and open **Claude Code** in your terminal, paste this to scaffold Phase 1:

  


> "Build a local-first web app called **dynosaur** using Next.js (App Router), Tailwind CSS, and Chokidar v6. It is a read-only viewer and change-tracker for clothing brand designs—I edit artwork externally in Photoshop or Procreate and export transparent PNGs.
>
>
>
>
> Requirements for v1:
>
>
>
>
> 1. Read garment folders from `~/dynosaur/garments/<slug>/` (create a sample folder with a placeholder README if missing). Each folder has `exports/`, `history/`, `inspo/`, and `meta.json`.
> 2. Watch `exports/` with Chokidar using `awaitWriteFinish` (2000ms) and `atomic: 100` so cloud syncs and Photoshop saves don't double-trigger. When a new `.png` arrives, copy the previous current image into `history/` with a timestamped name and update `meta.json`.
> 3. UI: A clean dashboard showing garment folder cards, and a detail page with: (a) a large PNG viewer with shirt-color backdrop swatches, (b) a Before/After comparison slider against the previous version, (c) a version timeline with a 1-line note input per version, and (d) status & material/print dropdowns persisted to `meta.json`.
> 4. Keep the architecture simple, well-commented, and explain how to run both the app and the watcher."

---

### 5. First Quick Sanity Check

Start on **Phase 1 only**—don't ask Claude to build all 4 phases in one shot. Once you can drop a PNG into `exports/` and see the Before/After slider update cleanly in your browser, you'll already have the core loop working and learning AI becomes way faster because every new feature plugs into a clean, working foundation.

  


**Sources**

1. [chokidar - NPM](https://www.npmjs.com/package/chokidar)
2. [Plans & pricing | Claude by Anthropic](https://claude.com/pricing)