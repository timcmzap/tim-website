# TODO-VERIFY

Claims in the UK electricity map that could not be pinned to a primary source, or
that will move. Everything else was checked against the source shown on its topic,
on the date in its `verifiedOn` field (18 of 54 topics still carry 10 August 2026;
`anaerobic-digestion` and the eight data topics were checked on 2 January 2027, the rest on 27 December 2026).

Last reviewed: **2026-12-27** (nine topics added 2027-01-02)

---

## 1. Needs a better source

| Claim | Where | What we have | What would fix it |
|---|---|---|---|
| **Bill split of a 24p rate** | `billBreakdown.ts` | RO, CfD, nuclear RAB and CCL are published rates. TNUoS is part published (draft 2027/28 band tariff). DUoS, metering, supplier/broker, Capacity Market, FiT and AAHEDC are estimates. Wholesale is the remainder. | A real invoice for a similar site, with permission, or a published non-domestic cost stack |
| **Wholesale share vs forward prices** | same | The remainder is 10.3p; the forward price quoted in `wholesale-market` is 11.5–12.7p. Explained in the method note. | Same as above |
| BSUoS at £12.49/MWh, Oct 2026 – Mar 2027 | `billBreakdown.ts` (sets the 5% share) | Secondary reports only | NESO's published fixed BSUoS tariff |
| RO cost of 3.27p/kWh | `levies` | Our own multiplication: 0.472 ROC/MWh × £69.34 | Both inputs from Ofgem / DESNZ; already consistent |
| Balancing cost of about £3.1bn, 2025/26 | `balancing-mechanism` | Secondary reports | NESO Annual Balancing Costs Report |
| 2027 forward price, £115–£127/MWh | `wholesale-market` | Published market commentary, 22 December 2026 | Delete it when stale; do not keep patching it |
| How often gas sets the price | `merit-order` | Kept in words ("very often", "much higher"). The only official figure found was for 2017. | A current NESO, DESNZ or Ofgem figure, with its year |
| Faults cleared in about a tenth of a second | `substation` | General engineering knowledge | A Grid Code or National Grid reference |
| G98 / G99 description | `behind-the-meter` | General knowledge; the linked source is Ofgem's RIIO-ED2 page | ENA engineering recommendations |
| How the half-hourly meter is wired, sealed and tested; readings sent automatically | `behind-the-meter` | General metering knowledge. Size, display, import/export registers and 30-minute storage follow a manufacturer's brochure for a common British meter (Elster A1700). The meter shown is an unbranded example and every number on it is made up. | Elexon Codes of Practice 3, 5 and 10 |
| Who appoints the Metering Service and Data Service: the customer, or the supplier if they have no contract | `metering-service` | EDF's page on deemed arrangements and its glossary; other suppliers' terms not checked | BSC Section J, or a second supplier |
| The DIP sends each message to everyone entitled to it, and carries readings to both supplier and Elexon; it is replacing the DTN | `data-platform` | Supplier glossaries and a search summary of the programme's design documents | DIP Rules on bscdocs.elexon.co.uk |
| 14 GSP Groups; losses added before the regional check; why the totals differ; correction shown as an even 2% for every supplier | `adding-up` | The matching is on Elexon's page. The rest is general knowledge, and real correction can fall unevenly by type of meter. | BSC Section S, Annex S-2 |
| First imbalance bill about a month after the day | `imbalance-bill` | Search summary of an Elexon page | BSC Section N or the payment calendar |
| Price set by the last 1 MWh; scarcity price built on £6,000/MWh; leftover cash shared by energy volume | `imbalance-bill` | Elexon pages read in summary only | Imbalance Pricing Guidance v17 |
| Runs at about 4 and 15 working days, then about 2, 4 and 7 months | `settlement-runs` | MHHS Programme transition design v2.3 (March 2025) and Key milestones. **Two decisions are pending:** final run to 4 months (March 2027) and first payment run to 7 working days (June 2027). | Re-check the milestones page in April and July 2027 |
| Triads ended for the main TNUoS charge in April 2023, and what remains for the locational part | `tnuos` | Ofgem's Targeted Charging Review covers the first half | CUSC Section 14 |
| The digester needs feeding every day and runs day and night; spare heat improves the economics | `anaerobic-digestion` | General engineering knowledge. Plant counts, gas use and methane content come from the linked briefing; the 35–40% efficiency is DUKES 2026 chapter 6, for renewable fuels generally | An operator or ADBA reference |
| Battery duration of one to two hours | `storage` | Commonly reported | A NESO or DESNZ fleet figure |
| Iberdrola's majority stake in SP Electricity North West | `network-owners` | Search result only; the site refused automated reading | The Iberdrola or CMA page |
| CCGT efficiency, substation layout, MPAN structure | `gas-generation`, `substation`, `mpan` | Wikipedia | Manufacturer data, National Grid, the REC |

Several primary sites refuse automated reading (Commons Library, LCCC, National Grid,
bills.parliament.uk). Claims that lean on them were checked through a second source and
are worth opening by hand once.

## 2. Verified, but will move

| Claim | Where | Re-check |
|---|---|---|
| TNUoS 2027/28 at £9.69bn, bands £46.15 and £780.10 a day (**draft**) | `tnuos` | By 31 January 2027, when final tariffs are due |
| CfD levy £5.529/MWh, nuclear RAB £5.151/MWh | `levies`, `lccc` | Each quarter |
| CCL 0.801p, then 0.827p from April 2027 | `ccl-vat` | Each April |
| DESNZ non-domestic average, 24.18p | `the-bill` | Each quarter |
| MHHS: 80% migrated, M15 on 7 May 2027 | `settlement` | May 2027 |
| Gate 2 Phase 2 connection offers paused, 18 December 2026 | `connections-queue`, `whats-changing` | Early 2027 |
| Energy Independence Bill (broker regulation), introduced 4 November 2026 | `brokers`, `whats-changing` | When it receives Royal Assent |
| BICS starts April 2027, Capacity Market relief October 2027 | `eii` | April 2027 |
| Constraint cost: £2bn, £3.9bn projected for 2027, £6.8–£7.7bn peak in 2030 | `constraints` | Annually |
| 2025 generation mix | `generation-mix` | When the 2026 year is published |
| Grid battery fleet, 7.5 GW | `storage` | Annually |
| First code manager appointed, December 2026 | `codes` | Every six months |

## 3. Decisions, not accidents

- **Distances between sites are compressed.** Every object is modelled at its real size,
  but a wind farm like this would be tens of kilometres offshore. The page says so.
- **Sites are generic.** Real ones are named only as models ("Modelled on Sizewell B").
- **"Follow the power", not "follow the electron".** Electrons in an AC line shuffle back
  and forth. The key says that pulses show the direction power is flowing.
- **Zonal pricing is stated as rejected** (July 2025).
- **Curtailment is framed as a lack of network capacity**, not as a fault of wind.
- **Every exemption is described as a transfer** to other bills.
