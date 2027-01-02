// Recurring-night watcher. For each venue page in data/watchlist.json that is due, fetch it,
// pull out the sentences that mention the things we watch for (quiz, bingo, karaoke...), and
// compare with last time. Anything new or changed goes into data/watch-report.json "needs review".
// A person (or the weekly Claude task) then confirms it into data/recurring.json, which the
// daily collector shows in the app as a weekly event.
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA, get, readHand, readJSON, writeJSON, text, tallinnToday, daysBetween } from './lib.js';

const WATCH = path.join(DATA, 'watchlist.json');
const STATE = path.join(DATA, 'watch-state.json');
const RECUR = path.join(DATA, 'recurring.json');
const today = tallinnToday();

const DEFAULT_WORDS = ['quiz', 'mälumäng', 'malumang', 'bingo', 'karaoke', 'open mic', 'jam', 'trivia', 'викторин', 'бинго'];
const DAYS = /(esmaspäev|teisipäev|kolmapäev|neljapäev|reede|laupäev|pühapäev|monday|tuesday|wednesday|thursday|friday|saturday|sunday|every|iga|igal|weekly|\b\d{1,2}[:.]\d{2}\b)/i;

const watchlist = await readJSON(WATCH, []);
const state = await readJSON(STATE, {});
const recurring = await readHand(RECUR);   // never write back a file we couldn't read
const report = { at: new Date().toISOString(), checked: [], needsReview: [], manual: [], stale: [], reconfirmed: [], errors: [] };

for (const w of watchlist) {
  if (w.paused) continue;
  // Pages we cannot fetch (Facebook, Instagram) are listed for a person to look at.
  if (w.manual || /facebook\.com|instagram\.com/.test(w.url)) {
    const last = state[w.id]?.manualCheckedAt;
    if (!last || daysBetween(last, today) >= (w.everyDays || 7)) report.manual.push({ id: w.id, name: w.name, url: w.url, lookFor: w.lookFor || DEFAULT_WORDS });
    continue;
  }
  const st = state[w.id] || {};
  if (st.checkedAt && daysBetween(st.checkedAt, today) < (w.everyDays || 7)) continue;

  try {
    const body = text(await get(w.url, { gap: 1500 }));
    // A confirmed night whose own words ("proof") are still on the venue's page is confirmed again, with nobody needed.
    for (const r of recurring) if (r.status === 'confirmed' && r.proof && r.url === w.url && new RegExp(r.proof, 'i').test(body)) { r.checked = today; report.reconfirmed.push(r.id); }
    const words = (w.lookFor || DEFAULT_WORDS).map(s => s.toLowerCase());
    // Sentences (or ~300 char windows) containing a watched word.
    const parts = body.split(/(?<=[.!?])\s+|\s{2,}|\s[•|]\s/);
    const hits = [...new Set(parts.filter(p => words.some(x => p.toLowerCase().includes(x)))
      .map(p => p.trim().slice(0, 300)))].slice(0, 12);
    const hash = crypto.createHash('sha1').update(hits.join('\n')).digest('hex');
    const changed = st.hash !== undefined && st.hash !== hash;
    const firstLook = st.hash === undefined;
    state[w.id] = { checkedAt: today, hash, found: hits.length > 0, snippets: hits };
    report.checked.push({ id: w.id, found: hits.length, changed });
    if (hits.length && (changed || firstLook)) {
      report.needsReview.push({ id: w.id, name: w.name, venue: w.venue, url: w.url, why: firstLook ? 'first look' : 'text changed',
        snippets: hits, looksScheduled: hits.some(h => DAYS.test(h)) });
    }
    // Watched word disappeared from a page that used to have it: the night may have ended.
    if (!hits.length && changed) report.needsReview.push({ id: w.id, name: w.name, url: w.url, why: 'watched words no longer on the page', snippets: [] });
  } catch (err) {
    report.errors.push({ id: w.id, url: w.url, error: String(err.message || err) });
  }
}

// Confirmed weekly nights that nobody has re-confirmed for 5 weeks get flagged.
for (const r of recurring) {
  if (r.status === 'confirmed' && (!r.checked || daysBetween(r.checked, today) > 35)) report.stale.push({ id: r.id, t: r.t, checked: r.checked || null });
}

await writeJSON(STATE, state);
if (report.reconfirmed.length) await writeJSON(RECUR, recurring);
await writeJSON(path.join(DATA, 'watch-report.json'), report);
console.log(`checked ${report.checked.length}, confirmed again ${report.reconfirmed.length}, needs review ${report.needsReview.length}, manual ${report.manual.length}, stale ${report.stale.length}, errors ${report.errors.length}`);
