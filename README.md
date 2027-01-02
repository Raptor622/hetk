# Hetk collectors

Collects temporary events in Tallinn from public sources into `site/events.json`, which the app (`site/index.html`) reads.

Run everything (venue check, then all collectors), about 6 minutes:

    npm run daily

Or one part: `npm run collect`, `npm run watch`. Node 20+ and no dependencies.

## Sources

| Source | How | Notes |
|---|---|---|
| Fienta | Public JSON API (`/api/v1/public/events?city=Tallinn`) | Many small events. Time slots of one event are folded into one. |
| Visit Tallinn | The JSON endpoint its own calendar page loads (`/api/v1/event`) | Curated, has map coordinates and a free flag. |
| Piletilevi | Public listing pages + schema.org Event data on each event page | No public API. Event pages cached 7 days, at most 400 new pages a run, about 1 request a second. Tallinn venue pages are learned automatically (`data/piletilevi-venues.json`). |
| Piletimaailm | Open data JSON feed | CC BY-SA 3.0: credit Piletimaailm in the app. |
| AKIS (Tallinn permits) | Open data XML feed of public-event permits | Finds small local outdoor events. No description or price; links to the permit. |
| Visit Estonia (national tourism data) | Open data XLSX on andmed.eesti.ee, read with the system `unzip` | CC BY 4.0. Mostly summer events; few in winter. |
| Curated | `data/curated.json`, hand-checked | Things no feed has (Old Town ice rink, museum shows). |
| Organisers | "Add your event" in the app → a private Google Sheet, approved by Enrik | Script, set-up and privacy: `docs/organisers.md`. Off while `site/js/config.js` is empty. |
| Weekend picks | `data/weekend.json`, chosen by Enrik | How: `docs/weekend-picks.md`. Gaps are filled by ranking. |
| Instagram | JSON files in `data/instagram/`, sent in by Muse | Format and rules: `docs/instagram-events.md`. Check with `npm run check:instagram`. Nothing is fetched from Instagram. |
| Weekly venue nights | `data/recurring.json`, filled from the venue watcher | Only entries with `"status": "confirmed"` are shown. |

If a source fails, its last good result (`data/sources/*.json`) is used, so the app never loses a whole source. `data/report.json` says what happened in the last run.

Rules applied to everything: Tallinn only, not online, not over, at most 6 months ahead for small events and 18 months for concerts, festivals, theatre, sport and anything on a ticket site, nothing open longer than ~13 months (that's permanent, not temporary). Duplicates across sources are merged (same date, similar title, similar venue). The merged event keeps links to every source.

## Weekly venue nights (quiz, bingo, karaoke)

`data/watchlist.json` lists venue pages to check every 7 days for words like quiz, mälumäng, bingo or karaoke. `npm run watch` writes `data/watch-report.json`:

- `needsReview`: a page mentions a watched word for the first time, or the text around it changed, or it disappeared.
- `manual`: Facebook and Instagram pages, which can't be fetched, so a person has to look.
- `stale`: confirmed nights not reconfirmed for 5 weeks.

To confirm a night, add it to `data/recurring.json`:

    {"id":"olearys-kristiine-quiz","t":"Quiz night (mälumäng)","v":"O'Learys Kristiine","addr":"Endla 45, Tallinn",
     "cat":["talk"],"wd":3,"time":"19:00","free":true,"url":"https://…","status":"confirmed","checked":"2027-01-06"}

`wd` is the weekday: 0 Sunday … 6 Saturday. Only confirm what the venue itself states (weekday and time).

A night is shown for 42 days after `checked`. Add `"proof"`, a pattern that is on the venue's page only while the night is on
(like `esmaspäev\\S*\\s+mälumäng`), and the weekly check renews it by itself. Without `proof`, someone has to update `checked`.

## Not collected, on purpose

- **kluub.ee**: good Tallinn listings with per-venue bar nights, and robots.txt allows event pages, but every request is answered with a Vercel "Security Checkpoint" (HTTP 429) that only a real browser passes. Not collected; ask kluub.ee for a feed or a data partnership. Möku bingo was added by hand from its listing (medium confidence).
- **huvi.tallinn.ee** (the city's "Mis toimub Tallinnas?", which replaced Kultuuriaken): it blocks automated clients with a browser check, and it has no open feed. Ask the city (huvi@tallinnlv.ee) for a data export or feed rather than working around the block.
- **Facebook / Instagram**: no permitted way to read public events. Venues go on the manual list, and events found on Instagram are sent in as files (see Sources).

## Running without your computer (GitHub)

`.github/workflows/daily.yml` runs twice a day on GitHub's servers (01:23 and 09:23 UTC; GitHub often starts it hours late), and
right after someone commits events or picks to `main`:
venue check → collect → (optional) translate → commit `data/` and `site/` → make pages for shared links → publish `site/` to GitHub Pages.

- No API key is needed for collecting. Page cache (`data/cache`) is kept with GitHub's cache, not in the repository.
- Translation of new titles runs only if the repository has a secret named `ANTHROPIC_API_KEY`
  (Settings → Secrets and variables → Actions). Without it, new titles show in their original language.
- Manual run: Actions → Daily events → Run workflow.
- GitHub Pages must be set to "GitHub Actions" (Settings → Pages → Source).

## The app

Plain files in `site/`, no build step. To see it on your computer:

    cd site && python3 -m http.server 8000      # then open http://localhost:8000

| File | What it is |
|---|---|
| `site/index.html`, `site/css/app.css` | Page and look. Colours are at the top of `app.css`. |
| `site/css/skyline.svg` | The Tallinn skyline in the home header. |
| `site/js/core.js` | Dates (always Tallinn time), filters, ranking, saved state. |
| `site/js/app.js` | Screens and taps. |
| `site/js/i18n.js` | English and Estonian text. The phone's language decides first; people can switch on Home or in Profile. |
| `site/js/covers.js`, `icons.js` | Drawn category covers, used when an event has no picture or it doesn't load, and icons (Lucide, ISC licence). |
| `src/pages.js` | Runs just before publishing: one small page per event and language (`e/…`, `et/…`) so shared links show a title, date and picture, and `404.html`, which sends links to old events on to the app's "over" message. Not kept in the repository. |
| `site/past.json` | Events that left the list in the last 30 days, written by the collector, so old links can say what the event was. |
| `site/js/map.js`, `site/basemap/`, `site/vendor/maplibre/` | The map, its background data and its library. |
| `site/venues.json` | Coordinates for addresses, written by `scripts/geocode.py`. |

### Pictures

Events from Fienta and Piletilevi carry the organiser's picture (`img` in `site/events.json`). The app shows it straight from
the seller's server, and nothing is copied into this repository. Only those two sites are allowed (`picture` in `src/lib.js`),
because Enrik has permission for them. Add another source there only with permission for it too.

### On phones

The site can be installed from the browser (Share → Add to Home Screen on iPhone, Install app on Android) and
opens offline with the last events it loaded. `site/manifest.webmanifest` holds the name and icons,
`site/sw.js` the offline copy.

### Map positions

    pip install pyarrow
    python scripts/geocode.py

Looks up each new address once, in the open address file for Tallinn (Overture Maps), and keeps the
result in `site/venues.json`. The daily workflow does this after collecting. To correct an address, add it
to `scripts/venue-fixes.json` and run `python scripts/geocode.py --redo`.

`scripts/basemap.py` (also needs `pip install shapely`) rebuilds the map background. Rarely needed.

**Before a public launch:** Overture lists its Estonian address source as "proprietary". Check the reuse
terms with the Estonian Land and Spatial Development Board. Map data is © OpenStreetMap contributors (ODbL).
