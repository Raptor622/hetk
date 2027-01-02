// Events found on Instagram, sent in as JSON files in data/instagram/ (format: docs/instagram-events.md).
// Nothing is fetched from Instagram. Every event is checked here: a bad one is skipped and the reason
// reported, so one mistake never stops the daily run.
//
//     npm run check:instagram      # check the files without collecting anything
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DATA, CATS, short, text, tallinnToday, daysBetween } from '../lib.js';

const DIR = path.join(DATA, 'instagram');
const KNOWN = ['id', 'title', 'titleEn', 'venue', 'address', 'start', 'end', 'weekday', 'times', 'categories', 'free', 'price', 'soldOut', 'cancelled', 'description', 'descriptionEt', 'url', 'ticketUrl', 'account', 'checked'];
const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const isText = s => typeof s === 'string' && s.trim() !== '';
const webUrl = s => { try { const u = new URL(s); return u.protocol === 'https:' ? u : null; } catch { return null; } };
const onInstagram = s => /^(www\.)?instagram\.com$/.test(webUrl(s)?.host || '');

export function check(x, today = tallinnToday()) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return ['is not an event object'];
  const bad = [];
  for (const k of Object.keys(x)) if (!KNOWN.includes(k)) bad.push(`unknown field "${k}"`);
  if (typeof x.id !== 'string' || !/^[A-Za-z0-9_-]{3,80}$/.test(x.id)) bad.push('id must be 3-80 letters, digits, - or _');
  for (const k of ['title', 'venue']) if (!isText(x[k])) bad.push(`${k} is missing`);
  for (const k of ['titleEn', 'address', 'price', 'description', 'descriptionEt', 'account']) if (x[k] != null && typeof x[k] !== 'string') bad.push(`${k} must be text`);
  for (const k of ['free', 'soldOut', 'cancelled']) if (x[k] != null && typeof x[k] !== 'boolean') bad.push(`${k} must be true or false`);
  if (!onInstagram(x.url)) bad.push('url must be the https://www.instagram.com/ post');
  if (x.ticketUrl != null && !webUrl(x.ticketUrl)) bad.push('ticketUrl must start with https://');
  if (!isDate(x.checked) || daysBetween(today, x.checked) > 1) bad.push('checked must be the date the post was read, YYYY-MM-DD');
  if (x.weekday != null) {
    if (!Number.isInteger(x.weekday) || x.weekday < 0 || x.weekday > 6) bad.push('weekday must be 0 (Sunday) to 6 (Saturday)');
    if (x.start != null && !isDate(x.start)) bad.push('start must be a real date, YYYY-MM-DD');
  } else if (!isDate(x.start)) bad.push('start must be a real date, YYYY-MM-DD');
  if (x.end != null && !isDate(x.end)) bad.push('end must be a real date, YYYY-MM-DD');
  if (isDate(x.start) && isDate(x.end) && x.end < x.start) bad.push('end is before start');
  if (x.times != null && !(Array.isArray(x.times) && x.times.every(t => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)))) bad.push('times must be a list like ["19:00"]');
  if (!Array.isArray(x.categories) || !x.categories.length || !x.categories.every(c => CATS.includes(c))) bad.push(`categories must be a list from: ${CATS.join(', ')}`);
  if (x.free === true && x.price) bad.push('use free or price, not both');
  return bad;
}

const toEvent = (x, today) => ({
  id: `instagram:${x.id}`, t: text(x.title), tEn: x.titleEn ? text(x.titleEn) : undefined,
  v: text(x.venue), addr: x.address ? text(x.address) : null, cat: [...x.categories],
  ...(x.weekday != null ? { kind: 'weekly', wd: x.weekday, s: x.start && x.start > today ? x.start : today, checked: x.checked } : { s: x.start }),
  e: x.end || null, times: x.times || [], free: !!x.free, price: x.price ? text(x.price) : null, soldOut: !!x.soldOut,
  d: short(x.description || ''), dEt: x.descriptionEt ? short(x.descriptionEt) : undefined, src: 'Instagram', url: x.url, also: x.ticketUrl ? [{ src: 'Tickets', url: x.ticketUrl }] : []
});

export default async function instagram(dir = DIR, today = tallinnToday()) {
  const items = [], rejected = [], seen = new Set();
  const files = (await fs.readdir(dir).catch(() => [])).filter(f => f.endsWith('.json')).sort();
  for (const file of files) {
    let list;
    try { list = [].concat(JSON.parse(await fs.readFile(path.join(dir, file), 'utf8'))); }
    catch (err) { rejected.push({ file, why: [`not valid JSON: ${err.message}`] }); continue; }
    for (const x of list) {
      const why = check(x, today);
      if (!why.length && seen.has(x.id)) why.push('this id is already used');
      if (why.length) { rejected.push({ file, id: x?.id, why }); continue; }
      seen.add(x.id);
      // A weekly night has to be seen again every 6 weeks, like the venue nights, and may have ended.
      if (x.cancelled || (x.weekday != null && ((x.end && x.end < today) || daysBetween(x.checked, today) > 42))) continue;
      items.push(toEvent(x, today));
    }
  }
  return { items, rejected, files: files.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { items, rejected, files } = await instagram();
  console.log(`${files} files, ${items.length} events ready, ${rejected.length} rejected`);
  for (const r of rejected) console.log(`- ${r.file}${r.id ? ` (${r.id})` : ''}: ${r.why.join('; ')}`);
  process.exitCode = rejected.length ? 1 : 0;
}
