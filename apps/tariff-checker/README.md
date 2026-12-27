# Tariff checker

Postcode → address → the energy tariff that looks cheapest for that home, and the grants it might get.

- The page: `projects/tariff-checker/` (plain HTML, CSS and JavaScript, no build step)
- Everything behind it: this folder

## Run it

```bash
node apps/tariff-checker/server/dev.mjs
```

Then open http://localhost:8898/projects/tariff-checker/. With an EPC key in `apps/tariff-checker/.env` you get real homes. Without one you get a made-up street with a yellow bar saying so. Prices are real either way.

```bash
node --test apps/tariff-checker/test/checker.test.mjs
```

## Going live with the address list

The page works on the live site without this. It skips the address list and asks the questions instead.

1. Sign in at https://get-energy-performance-data.communities.gov.uk with GOV.UK One Login and copy your bearer token.
2. Save it as `EPC_API_TOKEN=…` in `apps/tariff-checker/.env`. Git ignores that file. Restart the local server and try a postcode.
3. Put the function on Supabase, from this folder. Use your own project ref:
   `supabase secrets set --env-file .env --project-ref <ref>`, then
   `supabase functions deploy epc --no-verify-jwt --project-ref <ref>`
4. Put the function's address in `LIVE` in `projects/tariff-checker/js/config.js`.

Never put the token in anything under `projects/`. That folder is public.

**Before step 4, settle two things:**

- **Address licence.** Ordnance Survey and Royal Mail only allow EPC addresses to be used for [listed purposes](https://get-energy-performance-data.communities.gov.uk/guidance/licensing-restrictions) to do with the energy performance of buildings. Helping an occupier understand their own home fits. Matching tariffs may not. Ask MHCLG (mhclg.digital-services@communities.gov.uk) first.
- **Personal data.** Handling certificates for named addresses makes you a data controller. The function stores and logs nothing, but the site has no privacy notice yet.

## British Gas and Fuse

Neither has a price feed a website may use, and British Gas's terms forbid copying its site. They get in two ways:

1. **Now: a quote.** The reader copies in the rates from their quote and the page ranks it with the rest. Nothing is stored. It only handles one price all day.
2. **From 18 February 2027: the official feed.** Every electricity supplier to homes has to publish its tariffs in one format (licence condition SLC 11C). `server/official.mjs` reads it, and this copies the prices into `projects/tariff-checker/data/official/`:

```bash
node apps/tariff-checker/tools/fetch-official-tariffs.mjs
```

It says "not on the official register yet" until they join. When they do:

- **Read the first results before publishing them.** The reader has only met the feed's made-up supplier. Compare a few prices with the suppliers' own sites, and look for deals that aren't open to new customers, because the feed doesn't mark them.
- **Then run it every day**, for example with a scheduled GitHub Action that commits the files. The page ignores prices over three days old and goes back to asking for a quote.
- **Gas is optional in the feed.** If a supplier leaves it out, gas homes still get asked for a quote.

Specification and register: https://d4c64908e821.eu.kongportals.com. Questions: tariffinteroperability@retailenergycode.co.uk.

## Where the numbers come from

| What | Source | Changes |
|---|---|---|
| Prices | Octopus, E.ON Next and EDF price feeds, fetched live | Constantly |
| British Gas and Fuse | A quote the reader types in, then the official feed | See above |
| Similar homes | DESNZ NEED 2026, in `projects/tariff-checker/data/` | Yearly. Download the new tables, then run `tools/build-usage-data.py` |
| Grant rules | GOV.UK, gov.wales and mygov.scot, in `js/grants.js` | Often. Re-read each link, then change `CHECKED` |
| Sample certificates | MHCLG's [epb-data-warehouse](https://github.com/communitiesuk/epb-data-warehouse) test fixtures, MIT licence | Never |

Only the Octopus feed is documented. E.ON Next and EDF run on the same platform and theirs could stop without notice. If one does, the page says so and carries on with the others.

## Judgement calls

- With a certificate, heating is half EPC and half similar homes. EPC heat is first cut by the gap DESNZ measured between certificates and real meters.
- More adults means more energy, softened because bigger households already have bigger homes (powers of 0.8 for electricity and 0.5 for gas).
- Heat pumps give 2.8 units of heat per unit of electricity. An electric car adds 2,000 kWh. At least 90% of charging and 85% of storage heating lands in the cheap hours.
- When a home uses electricity through the day was read by eye from Figure 40 of the SERL Statistical Report, volume 2.
- A time-of-day tariff has to win by £60 a year before it beats a simple one, unless the home has an electric car or heat pump.
- Yearly costs assume today's prices hold for 12 months.
- ECO4 is left out because it closes on 31 December 2026.
