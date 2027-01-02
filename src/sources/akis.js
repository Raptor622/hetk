// AKIS: Tallinn's permit register for outdoor public events (open data, XML).
// Every outdoor public event in Tallinn needs a permit, so this finds small local things
// (district Christmas fairs, lantern walks, rink openings) that never reach ticket sites.
// It has no description or price: it is a "something is happening here" signal, linked to the permit.
// Listing: https://andmed.eesti.ee/datasets/urituste-%28avalik-uritus-ilutulestik-spordiuritus%29-load
import { get, decode, categorize, dmy, addDays, tallinnToday, norm } from '../lib.js';

const FEED = 'https://akis.tallinn.ee/kogunemised/xml/a77f0469';
const KEEP = { 'Avalik üritus': [], 'Spordiüritus': ['sport'] };   // skip fireworks and free-transport rows
const ISSUED_SINCE_DAYS = 300;   // the feed filters by permit date, so look back far enough for big summer events

const field = (rec, tag) => decode(rec.match(new RegExp(`<${tag}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`))?.[1] || '').trim();

// "27.12.2026 18:00 - 18:15" | "30.11.2026 - 06.01.2027" | "26.01.2027 00:00 - 30.01.2027 00:00"
function when(raw) {
  const out = [];
  for (const part of raw.split(/[;\n]+|,\s*(?=\d{1,2}\.\d{1,2}\.\d{4})/)) {
    const ds = [...part.matchAll(/(\d{1,2}\.\d{1,2}\.\d{4})(?:\s+(\d{1,2}:\d{2}))?/g)];
    if (!ds.length) continue;
    const s = dmy(ds[0][1]), e = ds[1] ? dmy(ds[1][1]) : null;
    let time = ds[0][2] || null;
    if (time === '00:00') time = null;
    out.push({ s, e: e && e !== s ? e : null, time: time ? time.padStart(5, '0') : null });
  }
  return out;
}

// Rough centre of the permit area from its KML (WGS84 lon,lat pairs).
function centre(kml) {
  const pts = [...kml.matchAll(/(2[34]\.\d+),(59\.\d+)/g)].map(m => [+m[1], +m[2]]);
  if (!pts.length) return {};
  const lng = pts.reduce((a, p) => a + p[0], 0) / pts.length, lat = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return { lat: +lat.toFixed(5), lng: +lng.toFixed(5) };
}

export default async function akis() {
  const since = addDays(tallinnToday(), -ISSUED_SINCE_DAYS);
  const today = tallinnToday();
  const out = new Map();
  for (let page = 1; page <= 200; page++) {
    const xml = await get(`${FEED}?alates=${since}&lehekylg=${page}`, { gap: 1000 });
    const recs = xml.split('<kogunemine>').slice(1);
    for (const rec of recs) {
      const kind = field(rec, 'kogunemise_liik');
      if (!(kind in KEEP)) continue;
      const name = field(rec, 'nimetus').replace(/\s+/g, ' ');
      if (!name) continue;
      const place = [field(rec, 'aadressi_tapsustus'), field(rec, 'toimumiskoht')].filter(Boolean)[0] || null;
      const district = field(rec, 'ehak_linnaosa').replace(/ linnaosa$/, '');
      const url = field(rec, 'menetlus_url');
      const geo = centre(field(rec, 'ruumiobjekt_kml'));
      for (const w of when(field(rec, 'toimumise_aeg'))) {
        if ((w.e || w.s) < today) continue;
        // One event is often several rows (one per place on a route): keep one per name and date.
        const key = `${norm(name)}|${w.s}`;
        const prev = out.get(key);
        if (prev) { if (w.time && !prev.times.includes(w.time)) prev.times.push(w.time); continue; }
        out.set(key, {
          id: `akis:${field(rec, 'id')}-${w.s}`,
          t: name, v: place ? place.replace(/\s+/g, ' ').slice(0, 120) : null,
          addr: district ? `${district}, Tallinn` : 'Tallinn', ...geo,
          cat: [...new Set(KEEP[kind].concat(categorize(name)))].filter((c, i, a) => c !== 'other' || a.length === 1),
          s: w.s, e: w.e, times: w.time ? [w.time] : [],
          d: `Public event with a city permit${district ? ' in ' + district : ''}. Details and organiser are on the permit page.`,
          dEt: `Avalik üritus, millel on linna luba${district ? ` (${district})` : ''}. Üksikasjad ja korraldaja on loa lehel.`,
          src: 'Tallinn permits (AKIS)', url
        });
      }
    }
    const pages = Number(xml.match(/<lehekylgi_kokku>\s*(\d+)/)?.[1] || 1);
    if (page >= pages || !recs.length) break;
  }
  return [...out.values()];
}
