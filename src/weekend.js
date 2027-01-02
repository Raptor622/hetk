// The hand-picked weekend list: data/weekend.json. How to fill it in: docs/weekend-picks.md.
// Mistakes in it never stop the daily run. They are skipped and reported.
//   npm run check:weekend     checks the file against the events now on the site
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DATA, SITE, addDays, readJSON, tallinnToday } from './lib.js';

const FILE = path.join(DATA, 'weekend.json');
export const slugOf = id => id.replace(/[^\w]/g, '-');
const plain = u => String(u || '').replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();

// Any day from Friday to Sunday names that weekend; Monday to Thursday names the coming one.
export function friday(ymd) {
  const wd = new Date(ymd + 'T00:00:00Z').getUTCDay();
  return addDays(ymd, wd === 0 ? -2 : wd === 6 ? -1 : 5 - wd);
}

export async function weekendPicks(events, today = tallinnToday(), file = FILE) {
  const picks = [], problems = [];
  let book;
  try { book = JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (err) { return { picks, problems: err.code === 'ENOENT' ? [] : [`data/weekend.json can't be read: ${err.message}`] }; }
  if (!book || typeof book !== 'object' || Array.isArray(book)) return { picks, problems: ['data/weekend.json must be { "date": [ … ] }'] };

  const bySlug = new Map(), byUrl = new Map();
  for (const e of events) for (const id of [e.id, ...(e.alt || [])]) if (!bySlug.has(slugOf(id))) bySlug.set(slugOf(id), e);
  for (const e of events) for (const u of [e.url, ...(e.also || []).map(a => a.url)]) { const k = plain(u); if (k) byUrl.set(k, (byUrl.get(k) || []).concat(e)); }

  for (const [day, list] of Object.entries(book)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) { problems.push(`"${day}" is not a date like 2027-01-08`); continue; }
    const w = friday(day);
    if (addDays(w, 2) < today) continue;     // an old weekend
    if (!Array.isArray(list)) { problems.push(`${day}: must be a list [ … ]`); continue; }
    list.forEach((p, i) => {
      const at = `${day}, pick ${i + 1}`, said = typeof p === 'string' ? p : p?.event;
      if (typeof said !== 'string' || !said.trim()) return problems.push(`${at}: "event" is missing`);
      const ref = said.trim(), hetk = ref.match(/\/(?:e|et)\/([\w-]+)\/?(?:[?#].*)?$/)?.[1] || ref.match(/#e-([\w-]+)$/)?.[1];
      // One ticket page can hold several dates: take the one on this weekend.
      const same = byUrl.get(plain(ref)) || [];
      const e = bySlug.get(hetk || slugOf(ref)) || same.find(x => x.s >= w && x.s <= addDays(w, 2)) || same[0];
      if (!e) return problems.push(`${at}: no such event on the site now: ${ref}`);
      const sun = addDays(w, 2), on = e.kind === 'weekly' ? [5, 6, 0].includes(e.wd) && e.s <= sun && (!e.e || e.e >= w) : e.s <= sun && (e.e || (e.kind === 'range' ? sun : e.s)) >= w;
      if (!on) return problems.push(`${at}: "${e.t}" is not on that weekend (${e.s}${e.e ? ' to ' + e.e : ''})`);
      if (!bySlug.has(hetk || slugOf(ref)) && new Set(same.map(x => x.t)).size > 1) problems.push(`${at}: several events share this link, took "${e.t}". The Hetk link from Share is exact`);
      const o = { w, id: e.id };
      for (const k of ['why', 'whyEt']) {
        const s = typeof p[k] === 'string' ? p[k].trim() : '';
        if (/[\u0400-\u04FF]/.test(s)) problems.push(`${at}: "${k}" has Russian letters, left out`);
        else if (s) { o[k] = s.slice(0, 140); if (s.length > 140) problems.push(`${at}: "${k}" is longer than 140 characters, cut`); }
      }
      if (!picks.some(x => x.w === w && x.id === e.id)) picks.push(o);
    });
  }
  return { picks, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { events } = await readJSON(path.join(SITE, 'events.json'), { events: [] });
  const { picks, problems } = await weekendPicks(events);
  for (const p of picks) console.log(`ok   ${p.w}  ${events.find(e => e.id === p.id).t}`);
  for (const p of problems) console.log(`FIX  ${p}`);
  if (!picks.length && !problems.length) console.log('No picks for this weekend or later. The app fills the list by ranking.');
  process.exitCode = problems.length ? 1 : 0;
}
