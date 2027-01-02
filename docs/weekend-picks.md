# Weekend picks

Home shows "5 things worth doing this weekend". You choose them in `data/weekend.json`. Anything you leave open
is filled with the best-ranked events of that weekend, so the list is never empty because nobody had time.

## Choosing

1. In Hetk, open the event, tap **Share** and copy the link.
2. On GitHub, open `data/weekend.json` on the `main` branch and press the pencil.
3. Write it like this and commit:

```json
{
  "2027-01-08": [
    {
      "event": "https://raptor622.github.io/hetk/e/fienta-123456/",
      "why": "The best small stage in town, and it's free.",
      "whyEt": "Linna parim väike lava, ja tasuta."
    },
    { "event": "https://fienta.com/another-event" }
  ]
}
```

- The date is any day of that weekend, Friday to Sunday. You can fill in several weekends ahead.
- `event` is the Hetk link, or the event's link at the ticket seller.
- `why` and `whyEt` are optional: one short line each, at most 140 characters. If only one is there, both languages show it.
- The order is the order on Home. The first five that are still on are shown, so a sixth or seventh is a reserve.

The site updates by itself a few minutes after you commit.

## What happens on its own

- A pick that is cancelled, over or no longer listed is left out, and the gap is filled by ranking.
- The list is called hand-picked only when every event shown is yours. If some are filled in, the text says so and your picks carry a tag.
- A mistake in the file never stops the site. The bad line is skipped, and the run on GitHub's Actions page shows a warning.

To check before committing: `npm run check:weekend`.
