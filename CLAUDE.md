# Hetk

What's-on app for Tallinn, aimed at 16–30 year olds. See README.md for the collectors.

- The app is `site/`, plain files with no build step: `index.html`, `css/app.css`, `js/` (`core.js` data and dates, `app.js` screens, `map.js` map, `covers.js` drawn covers). It reads `site/events.json` and `site/venues.json`. See "The app" in README.md.
- `site/events.json`, `site/venues.json` and most of `data/` are rewritten every morning by `.github/workflows/daily.yml`. Don't edit generated files by hand.
- That workflow runs on `main` and publishes `site/` to GitHub Pages. Do redesign work on the `redesign` branch and merge only when Enrik says so.
- The redesign is built on the `redesign` branch from the brief in `docs/redesign.md`. Read it before changing the UI.
- Weekend picks live in `data/weekend.json` (guide: `docs/weekend-picks.md`). Enrik chooses them; never add picks yourself.
- Events have a stable address, `e/<id>/`. Keep `slug()` and the `alt` ids working, or shared links break.
- The app is in English and Estonian: put every new text through `T()` and add its Estonian to `site/js/i18n.js`. In Estonian, events show their original title.
- Never show Russian text in the UI. Use the English title (`tEn`). `title()` and `venue()` in `core.js` handle events without one; don't print `e.t`, `e.v` or `e.d` directly.
