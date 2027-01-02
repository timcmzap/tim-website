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

## The address list

The live page gets addresses and certificates from a small Supabase function, `epc`. It is in its own `tariff-checker` project (free plan, London) and doesn't use the project's database.

- **Key.** The EPC bearer token is stored twice: as the secret `EPC_API_TOKEN` in Supabase (Edge Functions → Secrets), and in `apps/tariff-checker/.env` for the local server. Git ignores that file. Never put the token in anything under `projects/`, which is public. New tokens come from https://get-energy-performance-data.communities.gov.uk.
- **Access.** JWT checks are off because the page has no key to send. The function only answers requests that say they come from timcmaxwell.com or localhost. That stops other websites, but not someone who fakes the header.
- **Redeploying.** Send `index.ts` and `server/epc.mjs` side by side, import `./epc.mjs`, and keep JWT checks off.
- **Switching it off.** Empty `LIVE` in `projects/tariff-checker/js/config.js`. The page goes straight to the questions. It does the same if the function is down, or if Supabase pauses the project because nobody uses it.
- **Address licence.** Ordnance Survey and Royal Mail allow EPC addresses to be used for [listed purposes](https://get-energy-performance-data.communities.gov.uk/guidance/licensing-restrictions), including helping occupiers understand and improve their building's efficiency. The page doesn't name tariffs. Their full notice has to appear wherever addresses are shown, so keep it in `index.html`.
- **Personal data.** The function stores and logs nothing, and takes postcodes in the request body so they stay out of Supabase's logs. `projects/tariff-checker/privacy.html` is the notice. Update it if any of this changes.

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

## The pictures of homes

The street and the seven homes are renders of 3D models, made by the scripts in `render/`. Claude wrote the models as code. There are no photos, stock models or image-generator pictures.

- `homes.js` and `street.js` hold the buildings, in metres. `kit.js` holds the parts (windows, doors, tiles, chimneys, hedges) and `materials.js` the surfaces.
- `pathtracer.js` follows light around the scene on the graphics chip. It saves daylight, dusk and lamplight apart, and `finish.py` mixes them into day and dusk, lights off and on.

After a change, render the pictures it affects (about a minute a home, longer for the street), then develop them. It needs Chrome, Python with Pillow and numpy, and the packages in `apps/uk-electricity-map/node_modules`.

```bash
node apps/tariff-checker/render/render.mjs /tmp/homes '[["semi",{"spp":220}]]'
```

```bash
python3 apps/tariff-checker/render/finish.py page /tmp/homes projects/tariff-checker semi
```

The names are `street`, `detached`, `semi`, `end`, `mid`, `bungalow`, `flats` and `converted`. For a quick look, use a low `spp` and `finish.py look /tmp/homes semi`.

### Solar panels, batteries, heat pumps and cars

When someone says they have one, it appears on their house. `render/extras.js` has the models and where each stands on each home. Each is traced in place with the same light as the house, then saved as a see-through layer, `{name}-{day|dusk}-{solar|battery|heatpump|ev}.webp`, so any mix can sit over the plain picture. Keep them from overlapping each other.

The car is an electric Porsche Macan in pine green, modelled in `render/macan.js` with no badges. To look at it on its own, trace `macan-side`, `macan-front` or `macan-rear`. The older hatchbacks in `street.js` are only on the first page's street.

Trace the plain home and the additions, then turn them into layers. `only` skips the parts of the picture that don't change.

```bash
node apps/tariff-checker/render/render.mjs /tmp/homes '[["semi",{"spp":220}],["semi",{"spp":220,"add":["ev"],"only":true,"as":"semi-ev"}]]'
```

```bash
python3 apps/tariff-checker/render/finish.py add /tmp/homes projects/tariff-checker semi      # or semi:ev for just the car
```

The last command wants all four additions. If you change a home or its camera, redo its layers too. Don't run this alongside other heavy graphics work, as the chip can reset and take other apps' windows with it.

### Labels

The big picture on the result page is `{name}-{day|dusk}-on-big.webp`. The labels point at spots listed in `SPOTS` in `js/hub.js`, so check those if you change a building or the camera.

## Where the numbers come from

| What | Source | Changes |
|---|---|---|
| Prices | Octopus, E.ON Next and EDF price feeds, fetched live | Constantly |
| A year of Agile | Octopus price feed, fetched live when someone opens that section (`js/agile.js`) | Moves on by itself each month |
| When heating happens | Met Office Central England Temperature, 1991 to 2020 | Never |
| Car, heat pump and solar tariffs I can't price | Suppliers' own pages, listed in `UNPRICED` in `js/app.js` | Re-read each link now and then. Last read 28 December 2026, and EV Optimise on 2 January 2027 |
| British Gas and Fuse | A quote the reader types in, then the official feed | See above |
| Similar homes | DESNZ NEED 2026, in `projects/tariff-checker/data/` | Yearly. Download the new tables, then run `tools/build-usage-data.py` |
| Ratings, improvements, costs and savings | The home's own certificate, read by `server/epc.mjs`. Shown as the assessor's guide, with the year | With each new certificate |
| Grant rules | GOV.UK, gov.wales and mygov.scot, in `js/grants.js` | Often. Re-read each link, then change `CHECKED` |
| Sample certificates | MHCLG's [epb-data-warehouse](https://github.com/communitiesuk/epb-data-warehouse) test fixtures, MIT licence | Never |

Only the Octopus feed is documented. E.ON Next and EDF run on the same platform and theirs could stop without notice. If one does, the page says so and carries on with the others.

## Judgement calls

- With a certificate, heating is half EPC and half similar homes. EPC heat is first cut by the gap DESNZ measured between certificates and real meters.
- More adults means more energy, softened because bigger households already have bigger homes (powers of 0.8 for electricity and 0.5 for gas).
- Heat pumps give 2.8 units of heat per unit of electricity. An electric car adds 1 kWh for every 3.5 miles, and 7,000 miles unless they say otherwise. At least 90% of charging and 85% of storage heating lands in the cheap hours.
- When a home uses electricity through the day was read by eye from Figure 40 of the SERL Statistical Report, volume 2.
- A time-of-day tariff has to win by £60 a year before it beats a simple one, unless the home has an electric car or heat pump.
- Yearly costs assume today's prices hold for 12 months.
- A heat pump is assumed to run evenly through the day. Anyone who times it for the cheap hours will do better than the page says.
- A certificate can show a heat pump but never a car, and it can be ten years old. So the results page ticks what the certificate knows and asks about the rest.
- EDF's Heat Pump Tracker is priced as EDF's standard tariff with its discount hours taken off, because the feed only gives those hours at today's price (`followStandard`).
- Tariffs for solar and batteries aren't priced. What they're worth depends on the roof and the battery.
- Agile is never ranked, because nobody knows its next price. The page looks back over the last 12 full months instead, and compares that with today's price for the top tariff.
- Agile's old prices are read without VAT and given today's rate, because home energy went from 5% to zero in September 2026.
- On Agile, 90% of car charging lands in the day's cheapest four hours, and storage heaters fill up from 12:30am to 7:30am. "Moving" evening use means half of what's used from 4pm to 7pm goes to the cheapest six other hours.
- ECO4 is left out because it closes on 31 December 2026.
