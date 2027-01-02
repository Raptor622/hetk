// Piletilevi: Estonia's biggest ticket seller. No public API, but every event page carries
// schema.org Event data (date, venue, city, coordinates). We read the public listing pages,
// then each event page once a week (cached), and keep only events in Tallinn.
import path from 'node:path';
import { picture, get, cached, readJSON, writeJSON, DATA, short, categorize, splitLocal, dmy, decode, inTallinn } from '../lib.js';

const BASE = 'https://www.piletilevi.ee';
const LISTS = { all: null, music: 'music', theatre: 'theatre', museums: 'art', festivals: 'fest', family: 'family', christmas: 'season', 'for-the-soul': 'talk' };
const VENUES_FILE = path.join(DATA, 'piletilevi-venues.json');
const MAX_NEW_PAGES = 400;   // cap on uncached page fetches per run
const MAX_DATES_PER_SERIES = 15;

function cards(html) {
  const out = [];
  for (const chunk of html.split('<a href="/en/').slice(1)) {
    const m = chunk.match(/^(tickets|series)\/([A-Z0-9]{10})\/([^"]+)"/);
    if (!m) continue;
    const time = chunk.match(/data-cy="card-time"[^>]*>([^<]*)</)?.[1];
    const title = chunk.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1];
    const place = chunk.match(/data-cy="card-description"[^>]*>([^<]*)</)?.[1];
    out.push({ type: m[1], code: m[2], url: `${BASE}/en/${m[1]}/${m[2]}/${m[3]}`, time: decode(time || '').trim(), title: decode(title || '').replace(/<[^>]+>/g, '').trim(), place: decode(place || '').trim() });
  }
  return out;
}

function ldEvents(html) {
  const found = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const j = JSON.parse(m[1]);
      const graph = j['@graph'] || [j];
      for (const n of graph) if (String(n['@type']).includes('Event')) {
        // The event points at its picture by id; the picture itself is another entry in the same block.
        const pic = [].concat(n.image || [])[0], full = graph.find(x => pic?.['@id'] && x['@id'] === pic['@id']) || pic;
        const url = typeof full === 'string' ? full : full?.contentUrl || full?.url;
        found.push({ ...n, picture: url?.replace('/i/format=', '/i/width=690,format=') });
      }
    } catch { /* skip broken block */ }
  }
  return found;
}

export default async function piletilevi() {
  let budget = MAX_NEW_PAGES;
  // Stop asking after 400 pages, 9 minutes, or 4 failures in a row. Pages we already have are still used.
  const until = Date.now() + 9 * 60e3;
  let failed = 0;
  const stop = () => budget <= 0 || Date.now() > until || failed >= 4;
  const onFetch = ok => { budget--; failed = ok ? 0 : failed + 1; };
  const page = async url => (await cached(url, 7, { gap: 900, tries: 2, stop, onFetch })).body;

  // 1. Listing pages: category lists plus every Tallinn venue we have seen before.
  const venues = await readJSON(VENUES_FILE, {});
  const seen = new Map();
  const lists = Object.entries(LISTS).map(([slug, cat]) => [`${BASE}/en/tickets/${slug}`, cat])
    .concat(Object.keys(venues).map(u => [u, null]));
  for (const [url, cat] of lists) {
    let html;
    if (failed >= 4 || Date.now() > until) break;
    try { html = await get(url, { gap: 900, tries: 2 }); failed = 0; } catch { failed++; continue; }
    for (const c of cards(html)) {
      const prev = seen.get(c.code);
      if (prev) { if (cat && !prev.cats.includes(cat)) prev.cats.push(cat); continue; }
      seen.set(c.code, { ...c, cats: cat ? [cat] : [] });
    }
  }

  if (failed >= 4) throw new Error('the listing pages do not answer');
  failed = 0;

  // 2. Event pages. A series page lists its dates as separate ticket pages.
  const out = [];
  const addTicket = async (url, card) => {
    let html;
    try { html = await page(url); } catch { return; }
    for (const ev of ldEvents(html)) {
      const loc = ev.location || {};
      const addr = loc.address || {};
      if (!inTallinn(addr.addressLocality, loc.name)) continue;
      if (loc.url) venues[BASE + loc.url] = loc.name;
      const s = splitLocal(ev.startDate), en = splitLocal(ev.endDate);
      const name = decode(ev.name || card.title).replace(/''/g, '"').trim().replace(/^"([^"]*)"$/, '$1');
      // A card on 3+ category pages is a site-wide promotion, so its list categories mean nothing.
      const listCats = card.cats.length <= 2 ? card.cats : [];
      let cat = [...new Set(listCats.concat(categorize(name, card.title).filter(c => c !== 'other')))];
      if (!cat.length) cat = categorize(name, String(ev.description || '').slice(0, 400)).filter(c => c !== 'other');
      out.push({
        id: `piletilevi:${url.match(/tickets\/([A-Z0-9]{10})/)?.[1] || card.code}`,
        t: name, v: (loc.name || '').replace(/,\s*Tallinn$/i, '') || null,
        addr: [addr.streetAddress, addr.addressLocality].filter(Boolean).join(', ') || null,
        lat: loc.latitude ?? null, lng: loc.longitude ?? null,
        cat: cat.length ? cat : ['other'],
        s: s.date, e: en.date && en.date !== s.date ? en.date : null,
        times: s.time ? [s.time] : [],
        free: false, price: null,
        soldOut: /SoldOut/i.test(JSON.stringify(ev.offers || '')),
        cancelled: /Cancelled|Postponed/i.test(ev.eventStatus || ''),
        d: short(ev.description), src: 'Piletilevi', url, img: picture(ev.picture), series: card.type === 'series' ? card.code : undefined
      });
    }
  };

  for (const card of seen.values()) {
    if (card.type === 'tickets') { await addTicket(card.url, card); continue; }
    let html;
    try { html = await page(card.url); } catch { continue; }
    const links = [...new Set(html.match(/\/en\/tickets\/[A-Z0-9]{10}\/[^"?#]+/g) || [])].slice(0, MAX_DATES_PER_SERIES);
    for (const l of links) await addTicket(BASE + l, card);
  }

  await writeJSON(VENUES_FILE, venues);
  return out.filter(e => e.s && !e.cancelled).map(({ cancelled, ...e }) => e);
}
