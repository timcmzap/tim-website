# How UK Business Electricity Works — interactive 3D map

An interactive explainer covering the GB electricity system end to end: generation,
transmission, distribution, metering, settlement, contracts and charges — the
physical chain and the commercial chain, which run in opposite directions over
the same infrastructure.

Lives at **https://timcmaxwell.com/projects/uk-electricity-map/**

The rest of timcmaxwell.com is hand-written static HTML with no build step.
This page is the one exception. It is entirely self-contained: building it
touches nothing else on the site, and nothing else on the site needs rebuilding
when it changes.

---

## Layout

```
apps/uk-electricity-map/          ← source (this directory)
  src/
    data/
      content.ts                  ← ALL the copy. 37 topics. Edit this.
      billBreakdown.ts            ← bill-anatomy percentages. Edit this.
      types.ts                    ← the shape of a topic
    components/                   ← panel, controls, article, poster
    scene/                        ← the 3D diorama
    store.ts                      ← app state (zustand)
    hooks.ts                      ← theme, reduced motion, mobile, WebGL probe
  tools/make-preview.py           ← regenerates the social preview image
  index.html                      ← dev shell only (discarded at build)
  wrapper.html                    ← the real page: site nav, footer, meta tags

projects/uk-electricity-map/      ← BUILD OUTPUT. Do not hand-edit.
TODO-VERIFY.md                    ← claims that could not be sourced (repo root)
```

## Local development

```bash
cd apps/uk-electricity-map
npm install
npm run dev
```

Then open **http://localhost:5173/projects/uk-electricity-map/** — note the path.
The dev server mirrors the production `base`, so the bare `http://localhost:5173/`
will not work properly.

Dev pulls in the real `assets/styles.css` from the site root (served at
`/site-assets/` by a small dev-only middleware in `vite.config.ts`), so the
design system and theme toggle behave exactly as they do in production.

## Editing the content

**All prose lives in `src/data/content.ts`.** No copy is embedded in any
component. Each topic is one object:

```ts
{
  id: 'tnuos',                       // stable slug — used in #hash links
  title: 'TNUoS: paying for the pylons',
  layer: ['commercial', 'bill'],     // which layer toggles it appears under
  tourStop: { track: 'money', order: 8 },   // optional: a numbered tour stop
  camera: { position: [...], target: [...] },
  anchor: [x, y, z],                 // where the marker floats in the scene
  summary: '...',                    // 80–150 words, plain English
  deeper: '...',                     // optional "Go deeper" expansion
  jargon: [{ term: 'TNUoS', plain: '...' }],
  relatedIds: ['transmission-network'],
  source: 'https://...',             // primary source
  sourceLabel: 'NESO, ...',
  verifiedOn: '2026-08-10',          // ISO date you last checked it
}
```

Rules worth keeping to:

- **If you change a figure, change `verifiedOn`.** The panel footer renders
  "Last verified: \<date\>" to the reader. That date is a promise.
- Prefer structural facts over volatile numbers. Where a number is needed, date
  it in the prose as well, so a reader in 2029 can tell it has gone stale.
- Anything you cannot source belongs in `TODO-VERIFY.md`, not in the copy.
- `sections` at the bottom of the file controls the order and grouping of the
  written article. Every topic must appear in exactly one section.

Bill-anatomy percentages are separate, in `src/data/billBreakdown.ts`, because
they change most often. **They are an illustrative model, not a sourced
breakdown** — there is no official published breakdown of a non-domestic bill.
The `caveat` string in that file is rendered prominently in the UI and should
not be removed. See TODO-VERIFY.md item 1.

Changing copy needs no changes anywhere else. Edit, rebuild, done.

## Build and deploy

```bash
cd apps/uk-electricity-map
npm run build
```

This typechecks, then writes the static bundle straight into
`projects/uk-electricity-map/` at the repo root. Commit that directory along
with your source changes — GitHub Pages serves it directly.

```bash
git add apps/uk-electricity-map projects/uk-electricity-map
git commit -m "Update electricity map content"
git push
```

There is no deploy step beyond pushing.

### What the build does

- Discards the dev shell in `index.html` and emits `wrapper.html` instead, with
  the site's own nav, footer, Open Graph tags and `assets/main.js`. Vite's
  hashed asset tags are spliced in automatically.
- Splits the bundle so the ~690 kB of three.js sits behind the "Start exploring"
  button. Initial page load is ~255 kB (~82 kB gzipped); the 3D chunks only
  download on intent. Eager `modulepreload` hints for those chunks are stripped
  in `vite.config.ts` — without that, the browser fetches three.js on first
  paint and the poster gate is pointless.

### Social preview image

`preview.png` is generated separately, not by `npm run build`:

```bash
python3 tools/make-preview.py
```

It draws the card with Pillow rather than screenshotting the 3D scene, because
share cards are usually seen small, where a render turns to mush and a legible
title does the work. Re-run it only if the branding or title changes.

## Design and accessibility notes

- Every colour, radius and font comes from the site's CSS custom properties in
  `assets/styles.css`. Nothing new is invented, so the page follows the theme
  toggle for free — including the 3D scene, which reads `data-theme` and
  transitions between warm daylight and dusk rather than hard-cutting.
- **The written article below the canvas is a first-class deliverable, not a
  fallback.** It is the screen-reader experience, the no-WebGL experience, the
  slow-connection experience and the SEO surface. It should stand up as a piece
  of writing with the 3D removed entirely.
- The canvas cannot be tabbed through, so the "All points in this layer"
  disclosure below it is the real keyboard route to every topic. Enter opens,
  Escape closes, focus moves into the panel when it opens.
- `prefers-reduced-motion` disables camera easing, particle flow, rotor spin and
  wave motion. Hotspots and panels still work.
- Panels sit on solid `--surface`, never translucent glass over a busy render.
- Below 760px: particle counts drop to ~35%, shadows off, DPR capped at 1.5, the
  panel becomes a bottom sheet, and visitors are dropped straight into the
  guided tour rather than free orbit.

## Known issues

- `npm audit` reports two dev-only advisories in esbuild via Vite 5. They affect
  the local dev server only and are not present in the static output. Fixing
  them means a Vite major upgrade; not worth it for a page that ships as static
  files.
