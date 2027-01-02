// Fienta: public JSON API, 100 events per page. Many small events (workshops, gigs, kids' shows, talks).
import { picture, get, splitLocal, short, categorize, priceText, inTallinn } from '../lib.js';

const API = 'https://fienta.com/api/v1/public/events?country=EE&city=Tallinn';

const CAT = { music: 'music', theatre: 'theatre', dance: 'party', film: 'film', exhibition: 'art', art: 'art',
  family: 'family', food: 'food', festival: 'fest', sports: 'sport', conference: 'talk', business: 'talk',
  spirituality: 'talk', beauty: 'talk', tour: 'talk' };

export default async function fienta() {
  const raw = [];
  for (let page = 1; page <= 40; page++) {
    const j = await get(`${API}&page=${page}`, { json: true, gap: 800 });
    const list = j.events || [];
    raw.push(...list);
    if (list.length < 100) break;
  }

  // One event can be sold as many time slots (same series, same day): fold those into one item.
  const out = new Map();
  for (const e of raw) {
    if (e.attendance_mode === 'online' || e.is_public === false) continue;
    if (e.event_status && /cancel/i.test(e.event_status)) continue;
    if (!inTallinn(e.address, e.venue)) continue;
    const s = splitLocal(e.starts_at_local), en = splitLocal(e.ends_at_local);
    const key = `${e.series_id || e.id}|${s.date}`;
    const prev = out.get(key);
    if (prev) { prev.alt.push(`fienta:${e.id}`); if (s.time && !prev.times.includes(s.time)) prev.times.push(s.time); continue; }
    const cats = [...new Set((e.categories || []).map(c => CAT[c]).filter(Boolean)
      .concat(categorize(e.title).filter(c => c !== 'other')))];
    const price = priceText(e.price_from_string);
    out.set(key, {
      id: `fienta:${e.id}`, alt: [],
      t: e.title?.trim(),
      v: e.venue || null,
      addr: e.address || null,
      cat: cats.length ? cats : ['other'],
      s: s.date, e: en.date && en.date !== s.date ? en.date : null,
      times: s.time ? [s.time] : [],
      free: price === 'Free',
      price: price === 'Free' ? null : price,
      soldOut: /sold ?out|soldOut/i.test(e.sale_status || ''),
      d: short(e.description),
      src: 'Fienta',
      url: e.url,
      img: picture(e.image_small_url || e.image_url)
    });
  }
  return [...out.values()];
}
