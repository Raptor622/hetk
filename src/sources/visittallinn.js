// Visit Tallinn: the city tourism board's curated calendar. Its page is built in the browser from a
// JSON endpoint, so we read that endpoint directly (the same request the public page makes).
import { get, short, categorize, splitLocal, slugify } from '../lib.js';

const API = 'https://www.visittallinn.ee/api/v1/event?coord_x&coord_y&radius&limit&type&lang=eng&prefix=eng';

export default async function visitTallinn() {
  const list = await get(API, { json: true });
  const out = [];
  for (const e of list) {
    if (e.city && e.city !== 'Tallinn') continue;
    const catNames = (e.categories || []).map(c => c.name).join(' ');
    const cat = categorize(e.name, catNames);
    const times = (e.times && e.times.length ? e.times : [{ begin_date: e.begin_date, end_date: e.end_date, time: e.time }]);
    const url = e.webpage || `https://www.visittallinn.ee/eng/visitor/see-do/events/events/${e.id}/${slugify(e.name)}`;
    const base = {
      t: e.name?.trim(), v: e.place_name || null, addr: e.fullAaddress || e.address || null,
      lat: Number(e.g_coord_x) || null, lng: Number(e.g_coord_y) || null,
      cat, free: !!e.free, price: null, d: short(e.description), src: 'Visit Tallinn', url,
      kids: !!e.child_friendly
    };
    times.forEach((tm, i) => {
      const s = splitLocal(tm.begin_date).date, en = splitLocal(tm.end_date).date;
      const time = /^\d{1,2}:\d{2}/.test(tm.time || '') ? tm.time.slice(0, 5).padStart(5, '0') : null;
      out.push({ ...base, id: `visittallinn:${e.id}${times.length > 1 ? '-' + i : ''}`,
        s, e: en && en !== s ? en : null, times: time ? [time] : [] });
    });
  }
  return out;
}
