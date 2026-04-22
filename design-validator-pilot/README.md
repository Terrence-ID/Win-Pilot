# Design Validator — Pilot

A browser-only, frontend-only build of Design Validator. Drop an STL file and get a scored design-for-manufacturing report. Everything — STL parsing, BVH construction, all seven rule analyzers — runs in a Web Worker inside your browser. No server, no uploads, no accounts.

This is the pilot. The full build supports STEP, assemblies, custom rule configs, and an Electron desktop shell; see the main repo for that.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
```

To ship a static build:

```bash
npm run build     # writes to dist/
npm run preview   # serves dist/ locally
```

The output of `npm run build` is a pure static site — drop it on any web host (GitHub Pages, Netlify, S3+CloudFront, corporate intranet). There is no server-side component.

## How it works

1. **Upload.** `UploadZone` captures an `.stl` drop and hands the `File` object to the main app.
2. **Worker spin-up.** `useAnalysis` lazily creates a Web Worker (`src/worker/analyzeWorker.js`) on the first run.
3. **Parse + BVH.** The worker reads the file's ArrayBuffer, parses it as binary or ASCII STL (`src/utils/stl.js`), builds a `three-mesh-bvh` acceleration structure, and computes mesh stats.
4. **Analyze.** Each of the seven analyzers in `src/analyzers/` runs sequentially against the geometry. They return `{ passed, severity, title, description, impact, suggestion, faceIndices, metrics }`.
5. **Result round-trip.** The worker transfers the geometry Float32Arrays back to the main thread so `Viewer` can render *exactly* the triangles the analyzers saw — face-index highlighting lines up correctly.
6. **Optional AI.** If you've pasted an OpenAI key (kept in `sessionStorage`, nowhere else), the app calls `api.openai.com` directly to generate a plain-English explanation per issue. Falls back silently if the key is missing or a call fails.

## Analyzers

| Rule | What it checks |
|---|---|
| Minimum Wall Thickness | Ray-cast inward from face centroids; flag distances below threshold |
| Draft Angle | Face normal vs. +Z pull axis; flag near-vertical walls |
| Overhangs | Downward-facing faces whose tilt-from-horizontal is below threshold (FDM) |
| Sharp Internal Corners | Dihedral-angle + concavity test on shared edges |
| Hole Depth Ratio | Axis-aligned cylindrical-feature clustering; depth/diameter check |
| Undercuts | Shadow test along +Z for downward-facing faces |
| Assembly Clearance | No-op for STL pilot (see note below) |

**Clearance note.** STL has no assembly concept — every file is a single solid. The clearance analyzer returns a pass with a message explaining it needs a STEP assembly. The full (backend) build performs BVH↔BVH closest-point queries between parts.

## Extending

Add a rule in three steps:

1. Create `src/analyzers/myRule.js` exporting `{ id, name, description, defaultOptions, analyze(geometry, stats, options) }`.
2. Add it to the array in `src/analyzers/index.js`.
3. (Optional) add a threshold slider to `RulePanel.jsx`.

All seven analyzers follow the same contract. The worker calls them in order, catches errors per-analyzer, and aggregates results.

## What's not in the pilot

- STEP / IGES input (needs OpenCascade WASM; full build has it)
- Multi-part assemblies and clearance checks
- Custom rule presets via JSON configs
- Electron / offline desktop packaging
- Plugin hooks for SolidWorks, Fusion 360, Onshape

All of these exist in the full Design Validator build. The pilot is deliberately scoped to prove the browser-native approach works end-to-end.
