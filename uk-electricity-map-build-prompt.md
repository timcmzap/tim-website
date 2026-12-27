# Build prompt — "How UK Business Electricity Works": an interactive 3D map

Hand the whole of this file to a coding agent (Claude Code, Cursor, v0, etc.) as the brief. Everything below the line is the prompt.

---

## The brief

Build an interactive, browser-based 3D educational map that explains how the UK's business electricity system works, end to end: from generation through transmission, distribution, metering and settlement, all the way to a line on a business's bill. It will live as a page on timcmaxwell.com, a static site hosted on GitHub Pages.

The reader is someone **new to the energy industry** — a graduate joining a supplier, a new broker, someone moving in from an adjacent sector. They are smart but have no domain knowledge. They should be able to spend ten minutes with this and come away able to hold a conversation about TNUoS, DUoS, MPANs, the Balancing Mechanism and why a fixed-price contract isn't really fixed.

The map must cover **both the physical chain and the commercial chain**. Electrons and money travel in opposite directions over the same infrastructure, and the whole point of the piece is to make that legible. A pylon is not just a pylon; it's also a TNUoS charge.

### Visual approach

Semi-realistic 3D landscape. A stretch of recognisable British geography, stylised but not cartoonish: offshore wind in the sea at one end, an onshore substation, transmission towers marching inland, a distribution network through a town, and a light-industrial unit at the far end that is our example business customer. Rolling terrain, low cloud, believable materials. Think a well-made explainer diorama rather than a photorealistic simulation or a flat infographic.

Performance matters more than fidelity. Use instanced geometry for repeated objects (pylons, turbines, poles, buildings), baked lighting where possible, and keep the total download under ~5 MB. Target 60 fps on a 2021 MacBook Air and a usable ~30 fps on a mid-range Android phone.

### Interaction model

Two ways in, both available at once:

1. **A guided tour.** A "Follow the electron" / "Follow the money" toggle drives a scripted camera path through numbered stops. Each stop moves the camera, highlights the relevant part of the scene, dims the rest, and opens a content panel. Prev/next controls, a progress indicator, and a "jump to stop" list. Users should be able to break out of the tour at any point and start exploring freely, then rejoin.

2. **Free exploration.** Orbit, pan and zoom. Every meaningful object is a hotspot: hover gives a label, click opens the same content panel used by the tour. Clicking empty space closes the panel and returns to free orbit.

Layer toggles sit above both modes:

- **Physical** — the default. Infrastructure and power flow.
- **Commercial** — overlays contracts, trading, settlement and money flow onto the same scene. Charges attach visually to the assets that cause them.
- **Institutions** — floating markers showing who governs or operates each part: Ofgem, DESNZ, NESO, Elexon, the TOs, the DNOs, the supplier, the MOP, the broker.
- **Bill anatomy** — the money-flow view resolved into an animated stacked bar showing what fraction of a p/kWh business rate each element accounts for, with each segment linked back to its origin in the scene.

Animated flow along the network in both directions: glowing particle streams for power (generation → customer) and a differently-styled stream for money (customer → supplier → wholesale market, network operators, levy bodies, government). Speed and density should respond to the current tour stop rather than running at constant intensity everywhere, which reads as noise.

### Content the map must cover

Treat the following as the content spec. Each bullet is a hotspot or a tour stop. Write the copy in plain, direct English, roughly 80–150 words per hotspot, with an optional "go deeper" expansion for detail and a link out to the authoritative source.

**Generation**

- The current GB generation mix: CCGT gas, offshore and onshore wind, nuclear, solar, biomass, hydro and pumped storage, grid-scale batteries.
- Interconnectors to France, Belgium, Netherlands, Norway, Denmark and Ireland, and why flows reverse.
- Why gas usually sets the price even when it isn't most of the generation (marginal pricing / merit order). This is the single most counter-intuitive fact for a newcomer and deserves its own tour stop.
- Embedded generation: solar and CHP connected to the distribution network rather than transmission, and why that changes the economics.

**Transmission**

- 400 kV and 275 kV networks; the three transmission owners (National Grid Electricity Transmission in England and Wales, SP Transmission and SSEN Transmission in Scotland) and the fact that ownership is separate from operation.
- NESO — the National Energy System Operator, publicly owned since October 2024 — balancing supply and demand second by second, holding frequency near 50 Hz.
- The Balancing Mechanism: how NESO instructs plant up or down in the last hour before delivery, and how the cost lands on consumers via BSUoS.
- Constraints and curtailment: why Scottish wind gets paid to switch off, and what that costs.
- TNUoS: what transmission charges are, that they are locational, and how the Targeted Charging Review split them into a locational element and a fixed residual band.

**Distribution**

- The step down: 132 kV → 33 kV → 11 kV → 400/230 V, and where a given business sits depending on its size.
- The 14 distribution licence areas and the six DNO groups (UK Power Networks, SSEN Distribution, National Grid Electricity Distribution, Northern Powergrid, Electricity North West, SP Energy Networks). Make the point that a business does not choose its DNO and cannot switch it.
- IDNOs and new connections; the connections queue and why getting a new or upgraded connection has become a bottleneck.
- The DNO-to-DSO shift: networks moving from passive conduits to active managers of local flexibility.
- DUoS: red, amber and green time bands, the capacity (kVA) charge, the fixed band charge, and the practical consequence that when you use power matters as well as how much.

**The meter and the site**

- The MPAN: what the 13-digit core and the top line actually encode, and why it's the customer's real identity in this system.
- Half-hourly versus non-half-hourly settlement; whole-current versus CT metering; roughly where the boundary sits by site size.
- The Market-wide Half Hourly Settlement programme and why it changes the game for suppliers and customers alike.
- The supporting cast most newcomers have never heard of: Meter Operator (MOP), data services, and how those appear as separate line items or bundled charges.
- Available capacity (kVA), excess capacity penalties, and reactive power charges — a genuinely common source of unexpected cost.
- Behind the meter: onsite solar, batteries, CHP, EV charging, and demand-side response via aggregators.

**The commercial chain**

- The wholesale market: forward curve trading out several years, day-ahead auctions, within-day, and the imbalance price. Explain that suppliers hedge in advance, so today's headline gas price is not today's contract price.
- How a supplier builds a business quote: wholesale cost + network + levies + shape and volume risk + credit risk + margin.
- Contract types: fixed-term fixed price, fixed with pass-through charges, flexible or basket purchasing, deemed and out-of-contract rates, and the difference between them in real money.
- Brokers and TPIs: how they're paid (uplift baked into the unit rate), and Ofgem's commission-disclosure and ADR requirements for microbusinesses.
- Contract lifecycle: quote, credit check, letter of authority, objection window, change of tenancy, renewal, and the cost of doing nothing.
- Corporate PPAs, sleeved PPAs and virtual PPAs; REGOs and what a "100% renewable" tariff does and doesn't mean.

**Levies, taxes and policy costs**

- Renewables Obligation, Contracts for Difference and the LCCC, Feed-in Tariffs, Capacity Market supplier charge, Assistance for Areas with High Electricity Distribution Costs.
- Climate Change Levy, Climate Change Agreements, and the EII exemption scheme.
- VAT at 20%, with the 5% reduced rate for low-usage and qualifying sites.
- Make clear which of these are genuinely fixed by policy and which move.

**Who's in charge**

- DESNZ sets policy; Ofgem regulates through licences and RIIO price controls; NESO operates the system; Elexon runs settlement under the Balancing and Settlement Code; the codes themselves (BSC, CUSC, DCUSA, Grid Code) and how they get changed.
- Ongoing reform worth a short "what's changing" panel: REMA and the pricing-arrangements decision, the Clean Power 2030 target, connections queue reform, and the current RIIO price control period.

### Accuracy requirements

This is educational content on a personal site with the author's name on it, so being wrong is expensive.

- **Verify every number and every current-state claim against a primary source before writing it.** Ofgem, NESO, Elexon, DESNZ, National Grid ESO/NESO data portal, Nord Pool/EPEX, and the DNOs' own published tariffs. Do not write figures from memory.
- Prefer stable structural facts over volatile numbers. Where a number is needed, mark it clearly with the date it was accurate as of.
- Every hotspot's data record carries a `source` URL and a `verifiedOn` date. Render "Last verified: [date]" in the panel footer.
- Where something is genuinely contested, in flux, or mid-reform, say so rather than picking a side.
- Flag anything you could not verify in a `TODO-VERIFY.md` at the repo root rather than guessing.

### Content architecture

Keep all copy out of the components. Put it in a single typed data file — `src/data/content.ts` — as an array of nodes:

```ts
type Node = {
  id: string;
  title: string;
  layer: ('physical' | 'commercial' | 'institutions' | 'bill')[];
  tourStop?: { track: 'electron' | 'money'; order: number };
  camera: { position: [number, number, number]; target: [number, number, number] };
  anchor: [number, number, number];      // where the hotspot marker sits in the scene
  summary: string;                        // 80–150 words
  deeper?: string;                        // optional expansion
  jargon?: { term: string; plain: string }[];
  relatedIds?: string[];
  source: string;
  verifiedOn: string;                     // ISO date
};
```

Bill-anatomy percentages live in a separate `src/data/billBreakdown.ts` with their own source and date, since they'll need updating most often. Assume Tim will edit these files himself later; comment them clearly and don't require a rebuild of anything else to change copy.

### Technical requirements

- **React 18 + TypeScript + Vite + react-three-fiber + @react-three/drei.** Zustand or React context for state (active node, layer, tour position); no heavier state library.
- **Output must be a static bundle** that drops into the existing site. Build to `/projects/uk-electricity-map/` with `base` set accordingly in `vite.config.ts`, and provide a plain `index.html` wrapper that reuses the site's existing nav and footer markup. The site is hand-written static HTML on GitHub Pages with a CNAME at timcmaxwell.com — no build step currently exists for the rest of the site, so the 3D page must be self-contained and must not require the rest of the site to be rebuilt.
- **Match the existing design system.** The site loads `assets/styles.css`, which defines CSS custom properties: `--bg`, `--bg-2`, `--surface`, `--ink`, `--ink-2`, `--ink-3`, `--line`, `--accent` (`#FF5A1F` light / `#FF7A45` dark), `--accent-2` (`#FFB627`), `--radius-sm/md/lg`, and fonts `--font-display` (Space Grotesk), `--font-body` (Inter), `--font-mono` (JetBrains Mono). Use these variables for all UI chrome rather than inventing new colours.
- **Respect the theme toggle.** The site switches themes via a `data-theme="dark"` attribute on the root, controlled by a button with `data-theme-toggle`. Read that attribute and adapt the 3D scene too: warm daylight and pale sky in light mode, dusk with lit windows and glowing lines in dark mode. Transition smoothly, don't hard-cut.
- Lazy-load the 3D bundle behind a static poster image with a "Start exploring" button, so the page itself stays fast and the canvas only initialises on intent.
- Suspense boundaries with a real progress indicator during asset load.
- Handle WebGL unavailability gracefully.

### Accessibility and fallback

A 3D canvas is not accessible on its own, so build the non-3D path as a first-class feature rather than an afterthought:

- Every node in `content.ts` also renders into a **structured HTML article below the canvas** — headings, prose, and a text description of each relationship. This is the screen-reader experience, the no-WebGL experience, the mobile-data experience, and the SEO surface, all at once. It should be genuinely good to read on its own.
- Full keyboard navigation of hotspots: tab through them in tour order, Enter to open, Escape to close. Visible focus rings.
- `prefers-reduced-motion` disables camera easing and particle flow; hotspots and panels still work.
- ARIA live region announcing the active node when the tour advances.
- Text contrast against the 3D scene must hold up: panels sit on solid `--surface` backgrounds, not translucent glass over a busy render.

### Mobile

Assume a meaningful share of traffic is on a phone. Reduce particle counts and shadow quality below a width threshold, simplify to one-finger orbit and two-finger zoom, move the content panel to a bottom sheet, and default mobile users into the guided tour rather than free exploration.

### Deliverables

1. The Vite app source, buildable with `npm install && npm run build`.
2. The built static output in `/projects/uk-electricity-map/`.
3. A `README.md` covering local dev, how to edit content, and how to rebuild and deploy.
4. `TODO-VERIFY.md` listing every claim you could not source.
5. An entry added to the site's existing `projects.html` linking to the new page.
6. Open Graph and Twitter card meta tags plus a static preview image, since this is the sort of thing that gets shared.

### Build order

Work in this sequence and don't run ahead of it:

1. Research and write `content.ts` in full, with sources and verification dates. Get the content right before touching any geometry.
2. Build the HTML fallback article from that data. Confirm the piece works as pure text.
3. Scene scaffold: terrain, camera, lighting, theme response.
4. Assets and instancing: turbines, pylons, substations, buildings, the customer site.
5. Hotspots, panels, layer toggles.
6. Guided tour and camera choreography.
7. Flow animation and the bill-anatomy view.
8. Performance pass, mobile pass, accessibility audit.

Ask before making significant scope or content-scope decisions that aren't settled above. Show the content file for review before building the 3D scene on top of it.
