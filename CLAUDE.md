# Hetk

What's-on app for Tallinn, aimed at 16–30 year olds. See README.md for the collectors.

- The app is `site/index.html` (one file: HTML, CSS, JS). It reads `site/events.json`.
- `site/events.json` and most of `data/` are rewritten every morning by `.github/workflows/daily.yml`. Don't edit generated files by hand.
- That workflow runs on `main` and publishes `site/` to GitHub Pages. Do redesign work on the `redesign` branch and merge only when Enrik says so.
- A full redesign is planned: read `docs/redesign.md` before changing the UI.
- Never show Russian text in the UI. Use the English title (`tEn`).
