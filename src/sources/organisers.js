// Events sent in by organisers and approved by Enrik in a private Google Sheet (docs/organisers.md).
// The script gives only approved events, without contact details. They are checked again here.
import { CATS, daysBetween, get, short, tallinnToday, text } from '../lib.js';
import { ORGANISERS } from '../../site/js/config.js';

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
export const address = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(ORGANISERS) ? ORGANISERS : null;

export function toEvents(list, today = tallinnToday()) {
  return (Array.isArray(list) ? list : []).filter(x => x && /^[\w-]{4,40}$/.test(x.id || '') && x.title && x.venue && isDate(x.start) && (!x.end || (isDate(x.end) && x.end >= x.start)) && (x.end || x.start) >= today)
    .map(x => ({
      id: `organiser:${x.id}`, t: text(x.title), tEn: x.titleEn ? text(x.titleEn) : undefined, v: text(x.venue), addr: x.address ? text(x.address) : null,
      cat: CATS.includes(x.category) ? [x.category] : ['other'], s: x.start, e: x.end && daysBetween(x.start, x.end) > 0 ? x.end : null,
      times: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.time || '') ? [x.time] : [], free: x.free === true, price: x.free ? null : text(x.price || '') || null,
      soldOut: false, d: short(x.description || ''), src: 'Organiser', url: /^https:\/\/[^\s"'<>]+$/.test(x.url || '') ? x.url : null
    }));
}

export default async function organisers() {
  const j = await get(address, { json: true });
  if (!Array.isArray(j.events)) throw new Error('unexpected answer');
  return toEvents(j.events);
}
