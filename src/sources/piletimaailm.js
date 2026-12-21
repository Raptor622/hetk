// Piletimaailm (Estonian Drama Theatre's ticket shop): open JSON feed of everything on sale.
// Licence CC BY-SA 3.0, so the app credits Piletimaailm. Listing:
// https://andmed.eesti.ee/datasets/piletimaailm:-toimuvate-urituste-infovoog-%28api%29
import { get, short, categorize, inTallinn } from '../lib.js';

const FEED = 'https://www.piletimaailm.com/performances/feed.json';

export default async function piletimaailm() {
  const list = await get(FEED, { json: true });
  const out = [];
  for (const p of list) {
    if (!inTallinn(p.location_address_city, p.location_venue_name)) continue;
    if (p.state && /cancel/i.test(p.state)) continue;
    // "2026/12/21 17:00:00 +0200"
    const m = String(p.date).match(/(\d{4})\/(\d{2})\/(\d{2})\s+(\d{2}:\d{2})/);
    if (!m) continue;
    const venue = (p.location_venue_name || '').split(',')[0].trim();
    out.push({
      id: `piletimaailm:${p.id}`,
      t: (p.name_en && p.name_en !== p.name ? p.name : p.name)?.trim(),
      v: venue || null,
      addr: p.location_address_address || null,
      cat: categorize(p.category, p.name, p.short_description),
      s: `${m[1]}-${m[2]}-${m[3]}`, e: null, times: m[4] !== '00:00' ? [m[4]] : [],
      free: false, price: null,
      soldOut: p.free_seat_count === 0 || /sold/i.test(p.state || ''),
      d: short(p.short_description && p.short_description.length > 40 ? p.short_description : (p.full_description_plain || p.short_description)),
      src: 'Piletimaailm', url: p.info_url || p.buy_ticket_url
    });
  }
  return out;
}
