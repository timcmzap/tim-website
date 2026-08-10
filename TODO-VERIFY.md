# TODO-VERIFY

Claims in the UK electricity map that could **not** be pinned to a primary source,
or that are known to move and will need re-checking. Everything else in
`apps/uk-electricity-map/src/data/content.ts` was checked against the source
recorded on its node, on the date in its `verifiedOn` field.

Last reviewed: **2026-08-10**

---

## 1. Unverified — needs a primary source before it can be trusted

### 1.1 The bill anatomy percentages (highest priority)
**Where:** `src/data/billBreakdown.ts`
**Status:** Derived, not sourced. Deliberately labelled illustrative in the UI.

There is no official published breakdown of a *non-domestic* electricity bill.
Ofgem publishes one for the domestic price cap, which does not apply to
businesses. The split used here is anchored on market commentary that
non-commodity costs are roughly 60% of a typical 2026 business bill, with the
CCL element calculated from the published rate. The apportionment between
TNUoS, DUoS, BSUoS, levies, metering and supplier margin is **my estimate of
the usual order of magnitude, not a sourced figure.**

*To fix:* a Cornwall Insight or Energy UK non-domestic cost-stack publication,
or build the stack bottom-up from published TNUoS/DUoS/BSUoS tariffs for a
named example site. Until then the caveat string in that file must stay.

### 1.2 Total operational interconnector capacity
**Where:** `interconnectors` node.
**Status:** Avoided in the copy for this reason.

The named links and partner countries (IFA, IFA2, ElecLink, BritNed, Nemo Link,
North Sea Link, Viking Link, Moyle, East–West, Greenlink) are well established
and stated in the node. The **total GW figure is not** — Ofgem's interconnector
hub page does not list per-link capacities, and secondary sources mix
operational, consented and under-construction capacity freely.

*To fix:* NESO data portal per-interconnector net transfer capacity datasets,
summed, with the "operational as at [date]" boundary stated explicitly.

### 1.3 How often gas sets the marginal price
**Where:** `merit-order` node.
**Status:** Deliberately stated qualitatively ("very often") rather than as a
percentage.

The only Ofgem-linked figure found was 65.4% for **2017**, which is far too old
to publish given how much the generation mix has changed since. No current
official figure located.

*To fix:* NESO or DESNZ price-setting analysis, or Ofgem's State of the Market
report. If a current figure is found, add it with its year stated in the text.

### 1.4 Broker regulation timeline (2027 registration / 2028 enforcement)
**Where:** `brokers` node.
**Status:** Deliberately omitted from the copy.

The government response of October 2025 confirms Ofgem will regulate TPIs and
that legislation will follow "when parliamentary time allows" — no dates. The
widely repeated "registration opens 2027, enforcement 2028" timeline appears
only in broker and consultancy commentary, not in the government response. The
node says only what the government actually committed to.

*To fix:* watch for the enabling legislation and an Ofgem implementation
timetable, then add dates.

### 1.5 Whether locational TNUoS for HH demand is still Triad-based
**Where:** `tnuos` node, and the `Triad` jargon entry.
**Status:** Hedged. The jargon entry says Triads were "historically" used to set
demand transmission charges, and the node does not assert current mechanics for
the locational element.

Post-TCR the *residual* is definitely banded and no longer Triad-avoidable —
that much is confirmed by NESO's charging pages. Whether the *locational*
element for half-hourly demand remains Triad-based, and how MHHS affects it,
was not confirmed to my satisfaction from a primary source.

*To fix:* the current CUSC Section 14 charging methodology, or NESO's TNUoS
guidance for suppliers.

---

## 2. Verified but volatile — re-check on this cadence

| Claim | Node | Re-check | Why |
|---|---|---|---|
| CCL main rate 0.801p/kWh (2026/27), 0.827p (2027/28) | `ccl-vat` | Each April, and after every Budget | Uprated with RPI; rates published in advance |
| VAT de minimis 33 kWh/day, 1,000 kWh/month | `ccl-vat` | Annually | Stable for years, but it is a tax rule |
| 2025 generation mix (47% renewables / 28% gas / 11% nuclear / 10% imports) | `generation-mix` | Each January | Annual figure; replace with the next full year when published |
| Balancing costs ≈ £2bn/yr, >60% thermal constraints, up to £8bn by 2030 | `balancing-mechanism`, `constraints` | Annually | NESO revises in its annual balancing costs reporting |
| MHHS milestones: M14 28 Oct 2026, M15 7 May 2027, M16 2 Jul 2027 | `mhhs` | Every 6 months | These dates have moved before and may again |
| RIIO-3 transmission: 1 Apr 2026 – 31 Mar 2031, £28.1bn upfront | `transmission-network` | Annually | Set, but subject to reopeners and licence changes |
| RIIO-ED2 to 31 Mar 2028; RIIO-ED3 from 1 Apr 2028 | `distribution-network` | Annually | ED3 methodology still in development |
| EII network charging compensation 60% → 90% from 1 Apr 2026 | `eii` | Annually | Scheme design has changed repeatedly |
| BICS extending relief from April 2027 | `eii` | Before April 2027 | Announced but not yet in force; scope still moving |
| CfD AR7: ~14.7 GW contracted, 8.4 GW offshore wind (Jan 2026) | `levies` | After each allocation round | AR8 will supersede |
| First code managers appointed "during 2026" | `codes`, `whats-changing` | Every 6 months | Expected, not yet confirmed as done |
| TNUoS described as "fastest-moving cost" | `tnuos` | Each January when NESO publishes final tariffs | Directional claim; deliberately no figure given |

---

## 3. Deliberate editorial positions

Recorded here so they are decisions rather than accidents.

- **No TNUoS tariff figures are quoted.** 2026/27 residual increases are large
  and widely reported, but they vary by band and would be stale within a year.
  The node describes the mechanism and tells the reader to check current NESO
  tables.
- **The ~100 kW half-hourly boundary is described as a rule of thumb**, not a
  threshold, because what actually governs treatment is the metering, profile
  class and agreed capacity recorded against the MPAN.
- **Zonal pricing is stated as rejected.** This is the July 2025 REMA decision
  and is a live source of out-of-date briefings elsewhere; it is worth being
  explicit about.
- **Curtailment is framed as a network-capacity problem, not a wind problem**,
  with the compensation-level question flagged as a fair argument. This is a
  contested area and the copy says so rather than picking a side.
- **Every exemption is described as a transfer.** The `eii` node says plainly
  that costs not recovered from exempt sites are recovered elsewhere. That is
  arithmetic, not a political position, but it reads as one to some audiences.
