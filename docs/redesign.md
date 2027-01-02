# Redesign brief

Status: built on the `redesign` branch, including the skyline. Not merged. Merge only when Enrik says so.

## Goal

Replace the whole UI and UX, mobile first. Main inspiration: the Nomi Pass app. Take the general feel (floating search, filter chips, round category icons, sideways card rows, rounded floating bottom nav, clean detail page). Don't copy its logo, illustrations or exact design. Enrik has screenshots; ask him to attach them.

Main colours: dark gray and dark blue.

## Pages

1. **Home** (opens first, a scrolling feed, not a map): greeting and search on top, round category icons, then sideways rows of event cards: Tonight, This weekend, Near you, Ending soon. Each row has "See all".
2. **Map** (its own tab): full-screen map of Tallinn with category pins, search and filter chips on top, a time slider (now, tonight, tomorrow, weekend) that changes which pins show, and a pull-up sheet with event cards.
3. **Saved**
4. **Profile**: interests.
5. **Event page**: big picture area on top, then title, time, place, price, language, and buttons for tickets and directions.

## Keep

- Interests, saved events, search, category filters, free only, hide sold out, suggest an event
- The ranking logic (`score()`)
- English titles, source links, "also listed on" links and the data credits in the footer (the licences require credit)
- The localStorage keys `hetk.saved`, `hetk.mine`, `hetk.likes`, so nobody loses saved events

## What the data allows (checked 2027-01-01, 1842 events)

- **Coordinates:** only 556 events (30%) have `lat`/`lng`. Almost all Piletilevi and Visit Tallinn events do; only 8 of 1194 Fienta events do.
- **Quick win:** 126 events without coordinates are at a venue that another event already has coordinates for. Match by venue name.
- **Geocoding:** about 299 more venues need looking up. Nearly all events have `addr`. Do it in the collectors, once per venue, and cache the result in `data/` (like `piletilevi-venues.json`). Respect the geocoder's usage limits.
- Events without a location still show in Home and lists. The map says how many are not shown.
- **Images:** `events.json` has no image field. Check whether the sources offer images and allow reuse. Until then, use designed category artwork, not empty boxes.
- **Size:** `events.json` is about 1.1 MB. Load it once and don't render every event at once.

## Suggested order

1. New look, bottom nav, Home and event page
2. Coordinates in the collectors
3. Map page with time slider
4. Saved and Profile

## Later, not now

- Real GPS for "Near you" (now the person picks an area).
- Photos from more sources. Fienta and Piletilevi pictures are in (permission confirmed by Enrik); everything else uses drawn covers.
