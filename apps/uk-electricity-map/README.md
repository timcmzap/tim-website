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
    data/                         ← ALL the copy. Edit here.
      physical.ts                 ← 18 topics on the physical layer
      readings.ts                 ← 8 topics on the data layer
      commercial.ts               ← 28 topics on the commercial layer
      content.ts                  ← section order, layer titles, the scale note
      billBreakdown.ts            ← the illustrative 24p bill
      voltages.ts                 ← colours and labels for the map keys
      types.ts                    ← the shape of a topic
    components/                   ← page, panel, controls, markers, written version
    scene/
      Scene.tsx                   ← camera, render loop, adaptive resolution
      overlay.ts                  ← power flows, payment arcs, charge corridors
      pins.ts                     ← marker placement and overlap rules
      dissolve.ts                 ← fades between rooms, so nobody flies through a wall
    world/                        ← the landscape. 1 unit = 1 metre.
      plan.ts relief.ts           ← where everything is: sites, roads, lines, ground levels
      land.ts sky.ts sea.ts veg.ts        ← ground, sky, water, trees and hedges
      steel.ts                    ← pylons, insulators, conductors
      wind.ts plants.ts digester.ts subs.ts town.ts estate.ts cars.ts
      campus.ts                   ← the business park and Elexon's building
      indoors.ts meterroom.ts datahall.ts elexon.ts    ← rooms you go inside
      bigscreen.ts screens.ts     ← the wall screens and the figures on them
      folk.ts office.ts brand.ts                       ← staff, furniture, the two made-up companies
      textures.ts texgen.ts materials.ts               ← every texture is generated in code
      jobs.ts work.ts worker.ts   ← heavy sums shared between background threads
      patch.ts post.ts            ← haze, cloud shadows, film curve, bloom
    assets/                       ← the two poster images
  tools/
    check-content.mjs             ← ids, links, tours, word counts, bill = 100%
    check-lazy.mjs                ← three.js must stay out of the first load
    shots.mjs                     ← repeatable screenshots with the real GPU
    make-preview.py               ← resizes the share image
  wrapper.html                    ← the real page: site nav, footer, meta tags
  index.html                      ← dev shell only (discarded at build)

projects/uk-electricity-map/      ← BUILD OUTPUT. Do not hand-edit.
TODO-VERIFY.md                    ← claims that need a better source (repo root)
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

No explanatory copy lives in a component. Each topic is one object:

```ts
{
  id: 'tnuos',                       // stable slug, used in #hash links
  mode: 'commercial',                // the one layer it belongs to
  lens: 'money',                     // commercial only: 'money' or 'who'
  title: 'TNUoS: paying for the pylons',
  short: 'Transmission charge',      // marker label
  tag: 'TNUoS',                      // small second line on the marker
  stop: 8,                           // optional: place in that layer's tour
  view: { pos: [x, y, z], target: [x, y, z], fov: 44 },  // y is height above ground
  pin: [x, heightAboveGround, z],
  facts: [{ k: 'By 2031/32', v: '£13.8bn (forecast)' }],
  summary: '...',                    // 70–150 words
  deeper: '...', jargon: [...],
  mirror: 'transmission-network',    // the same place on the other layer
  relatedIds: ['network-owners'],
  source: 'https://...', sourceLabel: 'NESO, ...', verifiedOn: '2026-12-27',
}
```

- **If you change a figure, change `verifiedOn`.** The reader sees that date.
- Anything you cannot source belongs in `TODO-VERIFY.md`.
- The bill split is illustrative. Its caveat is shown wherever the numbers are, and
  must stay. The working is in the comment at the top of `billBreakdown.ts`.

`npm run build` runs `check-content.mjs` first and stops on a broken link, a gap in a
tour, or a bill that does not total 100%.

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

- Emits `wrapper.html` instead of the dev shell, with the site's nav, footer and Open
  Graph tags. Hashed asset tags are spliced in.
- Keeps three.js and the landscape (1 MB, 292 kB gzipped) behind the choice of layer.
  The first load is about 300 kB including one poster. Everything together is 1.7 MB.

### Posters and share image

Both are photographs of the real scene, so re-shoot them if the landscape changes. With
the dev server running and Chrome started with
`--headless=new --remote-debugging-port=9333`:

```bash
node tools/shots.mjs 9333 out jobs.json 1920x1080 2
```

`window.__uem.view({ g: true, pos: [2840, 30, 40], target: [2700, 30, -30], fov: 40 })`
is the poster view (dev builds only). The share image is that poster at 1200×630 with the
title over it; `tools/make-preview.py` writes the final file.

## Design and accessibility notes

- **The written version is only for browsers that cannot show the map.** There, "Prefer to read"
  loads it. Everyone else reads inside the map, and search engines see only the page intro.
- Markers are real buttons. "Topics" lists every topic for keyboard use, Escape closes,
  and focus moves to the heading of a topic when it opens.
- `prefers-reduced-motion` freezes the scene and cuts between views.
- The scroll wheel only zooms after a click inside the map, so it never traps the page.
- Phones get a lighter world (decided once, at start) and begin in the tour.
- Resolution drops when frames run slow. Below that, small distant detail is skipped.
- Colours, fonts and radii come from `assets/styles.css`, and the scene follows the
  site's theme toggle: daylight or dusk.

## Loading

Textures and ground heights are worked out on background threads (`jobs.ts`), so
anything `work.ts` imports must not import three.js. If a browser won't start them, the same
code runs on the page instead. The 3D chunk starts downloading when someone points at,
touches or tabs to the picture, and the loading screen lifts once real frames are drawn.

Elexon's building is modelled on 350 Euston Road, London, where it has the fourth floor:
seven storeys, with glass atria to the south and east. Sizes and finishes are my own. Its name
is in plain lettering, not its logo. Data Service Co. and Metering Service Co. are made up.

## People

The staff are twelve characters from Microsoft's Rocketbox library (MIT licence, in
`public/people-licence.txt`, which ships with the site). None of them is a real person.
`tools/people/` turns the originals into the small files in `src/people/`:

```bash
node tools/people/build.mjs <rocketbox folder>        # shapes and movement
node tools/people/build.mjs <rocketbox folder> far    # tiny figures for the business park
python3 tools/people/textures.py <rocketbox folder>   # images, and half-size ones for phones
```

`cast.mjs` says who is who and what each of them does. The originals are about 1 GB and are
not in this repository. Run `build.mjs` first, because the image step needs its output.

Nothing is fetched until someone opens the Data layer or flies close to a room. The engineer
comes first, then the data company, then Elexon. To look at anyone close up, run the dev server and open
`/projects/uk-electricity-map/tools/people/lab.html?p=dan-type,ruth-point`.

## Known issues

- `npm audit` reports two dev-only advisories in esbuild via Vite 5. They affect
  the local dev server only and are not present in the static output. Fixing
  them means a Vite major upgrade; not worth it for a page that ships as static
  files.
