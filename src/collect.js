// Daily run: collect every source, merge duplicates, drop past and permanent things,
// write site/events.json for the app and data/report.json for us.
import path from 'node:path';
import { DATA, SITE, readHand, readJSON, writeJSON, tallinnToday, addDays, daysBetween, norm, CATS, categorize, isBar, isLow, NOT_EVENT, langOf } from './lib.js';
import fienta from './sources/fienta.js';
import piletilevi from './sources/piletilevi.js';
import visitTallinn from './sources/visittallinn.js';
import akis from './sources/akis.js';
import piletimaailm from './sources/piletimaailm.js';
import tourismdb from './sources/tourismdb.js';
import { weekendPicks } from './weekend.js';
import organisers, { address as organisersOn } from './sources/organisers.js';
import instagram from './sources/instagram.js';

const SOURCES = { fienta, piletilevi, visittallinn: visitTallinn, piletimaailm, akis, tourismdb };
const PRIORITY = ['Curated', 'Venue website', 'Fienta', 'Piletilevi', 'Piletimaailm', 'Organiser', 'Visit Tallinn', 'Visit Estonia (national tourism data)', 'Instagram', 'Tallinn permits (AKIS)'];
const HORIZON_DAYS = 180;      // how far ahead we keep small one-off events
// Concerts, festivals, big sport and anything already on sale at a ticket site are announced
// far ahead (a summer stadium concert goes on sale a year before), so they are kept for longer.
const BIG_HORIZON_DAYS = 550;
const TICKET_SITES = ['Fienta', 'Piletilevi', 'Piletimaailm'];
const BIG_CATS = ['music', 'fest', 'sport', 'theatre'];
const PERMANENT_DAYS = 400;    // anything open longer than this is not "temporary"

const today = tallinnToday();
const report = { at: new Date().toISOString(), today, sources: {}, dropped: {} };
const drop = (why, n = 1) => { report.dropped[why] = (report.dropped[why] || 0) + n; };

// 1. Run each source. If one fails, keep its last good result so the app never loses a whole source.
const all = [];
for (const [name, run] of Object.entries(SOURCES)) {
  const file = path.join(DATA, 'sources', name + '.json');
  const t0 = Date.now();
  try {
    // No source may hold up the others for long.
    let timer;
    const items = await Promise.race([run(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('took too long')), 12 * 60e3); })]).finally(() => clearTimeout(timer));
    if (!items.length) throw new Error('returned no events');
    // A source that suddenly loses a third of its events has a bad day: keep the missing ones from last time.
    const last = ((await readJSON(file, null))?.items || []).filter(e => (e.e || e.s) >= today), have = new Set(items.map(e => e.id));
    const missing = items.length < last.length * 0.7 ? last.filter(e => !have.has(e.id)) : [];
    if (missing.length) console.log(`::warning::${name} gave only ${items.length} events, ${missing.length} kept from last time`);
    items.push(...missing);
    await writeJSON(file, { at: new Date().toISOString(), items }, false);
    report.sources[name] = { ok: true, count: items.length, seconds: Math.round((Date.now() - t0) / 1000) };
    all.push(...items);
  } catch (err) {
    const last = await readJSON(file, null);
    report.sources[name] = { ok: false, error: String(err.message || err), usingCopyFrom: last?.at || null, count: last?.items?.length || 0 };
    if (last?.items) all.push(...last.items);
  }
  console.log(name, report.sources[name]);
}

// Organisers' approved events. None is fine, so this isn't one of SOURCES either.
if (organisersOn) {
  const file = path.join(DATA, 'sources', 'organisers.json');
  try {
    const items = await organisers();
    await writeJSON(file, { at: new Date().toISOString(), items }, false);
    report.sources.organisers = { ok: true, count: items.length }; all.push(...items);
  } catch (err) {
    const items = (await readJSON(file, null))?.items || [];
    report.sources.organisers = { ok: false, error: String(err.message || err), count: items.length }; all.push(...items);
  }
}
// Files written by hand. After a typing mistake the last good copy is used, with a warning on the run's page.
const hand = async name => {
  const good = path.join(DATA, 'sources', name + '.json');
  try { const list = await readHand(path.join(DATA, name + '.json')); await writeJSON(good, { items: list }, false); return list; }
  catch (err) { console.log(`::warning file=data/${name}.json::${err.message.replace(/\n/g, ' ')}`); return (await readJSON(good, null))?.items || []; }
};
// Hand-checked events, and weekly venue nights confirmed by the weekly check.
const curated = (await hand('curated')).map(e => ({ ...e, src: e.src || 'Curated', curated: true }));
const recurring = (await hand('recurring')).filter(r => r.status === 'confirmed' && r.checked && daysBetween(r.checked, today) <= 42)
  .map(r => ({ id: `weekly:${r.id}`, t: r.t, v: r.v, addr: r.addr || null, cat: r.cat || ['other'], kind: 'weekly', wd: r.wd,
    s: r.since || today, e: r.until || null, times: r.time ? [r.time] : [], free: !!r.free, price: r.price || null,
    d: r.d || '', src: 'Venue website', url: r.url, checked: r.checked, tEn: r.tEn, tEt: r.tEt, dEt: r.dEt, lang: r.lang }));
report.sources.curated = { ok: true, count: curated.length };
report.sources.recurring = { ok: true, count: recurring.length };
// Events sent in from Instagram posts (data/instagram/). No files is fine, so this isn't one of SOURCES.
const insta = await instagram();
report.sources.instagram = { ok: true, count: insta.items.length, rejected: insta.rejected };
if (insta.rejected.length) console.log('instagram, rejected:', JSON.stringify(insta.rejected));
all.push(...curated, ...recurring, ...insta.items);

// 2. Clean up and classify.
const kept = [];
for (const e of all) {
  if (!e.t || !e.s) { drop('missing title or date'); continue; }
  // A party that runs past midnight belongs to the night it starts, not to the next day too.
  if (e.e && e.kind !== 'weekly' && daysBetween(e.s, e.e) === 1) e.e = null;
  e.adult = /cuddle party|play party|kink|fetish|18\+|k-?18|ainult täisealistele/i.test(e.t) || undefined;
  if (NOT_EVENT.test(e.t)) { drop('not an event (gift card, pass, office)'); continue; }
  if (e.kind !== 'weekly') {
    const end = e.e || e.s;
    if (end < today) { drop('already over'); continue; }
    const big = TICKET_SITES.includes(e.src) || (e.cat || []).some(c => BIG_CATS.includes(c));
    if (e.s > addDays(today, big ? BIG_HORIZON_DAYS : HORIZON_DAYS)) { drop(big ? 'more than 18 months away' : 'small event more than 6 months away'); continue; }
    const span = daysBetween(e.s, end);
    if (span > PERMANENT_DAYS && !e.curated) { drop('permanent (open over a year)'); continue; }
    e.kind = e.kind || (span > 3 ? 'range' : 'once');
  }
  // Categories every source shares: parties, comedy, bars and drinks.
  e.cat = [...new Set((e.cat || []).concat(categorize(e.t).filter(c => c === 'party' || c === 'comedy')))];
  if (isBar(e.t, e.v)) e.cat.push('bar');
  // Nightlife ("party"): club and DJ nights, bar nights (quiz, bingo, karaoke, open mic) and late gigs.
  const late = (e.times || []).some(t => t >= '21:00' || t < '04:00');
  const club = /\b(club|klubi|kluub|baar|bar|pub|pubi|lounge|terminal|fonoteek|sveta|kivi paber|tapper|von krahl|helikopter|hungerburg)/i.test(e.v || '');
  // Bars & drinks stays its own filter; a bar event is Nightlife only when it's a night (20:00+) or a bar game night.
  const evening = (e.times || []).some(t => t >= '20:00' || t < '04:00');
  if ((e.cat.includes('bar') && evening) || (e.cat.includes('music') && (late || (club && (e.times || []).some(t => t >= '18:00')))) || /quiz|mälumäng|bingo|karaoke|open mic|dj\b/i.test(e.t)) e.cat.push('party');
  // Evening New Year's Eve and holiday parties at restaurants, hotels and venues count as nightlife too.
  if (/new year|nye\b|aastavahetus|vana-aasta|uusaasta|silvester|новогод|новый год|christmas party|jõulupidu|after ?party|aftekas|gala ?ball|galaball|disco|disko/i.test(e.t) && (e.times || []).some(t => t >= '18:00')) e.cat.push('party');
  if (e.cat.includes('comedy')) e.cat = e.cat.filter(c => c !== 'theatre');
  e.cat = [...new Set(e.cat)].filter(c => CATS.includes(c));
  if (e.cat.length > 1) e.cat = e.cat.filter(c => c !== 'other');
  e.low = isLow(e.t, e.cat) || undefined;
  if (!e.cat.length) e.cat = ['other'];
  e.times = [...new Set(e.times || [])].sort();
  kept.push(e);
}

// Language of the listing, and an English title where the original isn't English.
// Translations live in data/translations.json (original title -> English). Titles still
// missing one are written to data/to-translate.json for the daily task to translate.
const translations = await readJSON(path.join(DATA, 'translations.json'), {});
const toTranslate = new Set();
for (const e of kept) {
  const titleLang = langOf(e.t);
  e.lang = langOf(e.d) || titleLang || null;
  const needs = titleLang === 'et' || titleLang === 'ru' || (!titleLang && (e.lang === 'et' || e.lang === 'ru'));
  if (!needs) continue;
  const en = translations[e.t] ?? translations[e.t.replace(/^"|"$/g, '')];   // older titles were saved without the outer quote mark
  if (en) { if (en !== e.t) e.tEn = en; } else if (!e.tEn) toTranslate.add(e.t);
}
await writeJSON(path.join(DATA, 'to-translate.json'), [...toTranslate]);
report.untranslated = toTranslate.size;

// 3. Merge duplicates: same start date (or same run) and a similar title at a similar venue.
const tokens = s => new Set(norm(s).split(' ').filter(w => w.length > 2));
const jac = (a, b) => { if (!a.size || !b.size) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };
// The same event at two sellers is often written in two languages, or with the theatre's name added. So across
// sellers we also compare the English titles, without filler words and the venue's own name.
const FILLER = new Set('the and for with concert kontsert exhibition naitus experience immersive show live auditorium auditoorium kumu tallinn tallinna estonia 2026 2027 music festival'.split(' '));
const core = (e, vt) => { const all = [...tokens(e.tEn || e.t)], own = all.filter(w => !FILLER.has(w) && !vt.has(w)); return new Set(own.length ? own : all); };
const inside = (a, b) => a.size > 0 && [...a].every(w => b.has(w));
const place = v => /^(tallinn|different places|various)\b/i.test((v || '').trim()) ? new Set() : new Set([...tokens(v || '')].filter(w => !['plats', 'square', 'tallinn', 'tallinna'].includes(w)));
const sameElsewhere = (o, e, c) => {
  if (o.src === e.src || o.kind !== e.kind || e.kind === 'weekly') return false;
  const same = jac(o._core, c) >= 0.5 || inside(o._core, c) || inside(c, o._core);
  if (!same) return false;
  const a = place(o.v), b = place(e.v), near = !a.size || !b.size || jac(a, b) > 0;
  if (e.kind === 'range') return near && o.e === e.e;
  return !!e.times[0] && o.times.includes(e.times[0]) && (near || (Math.min(o._core.size, c.size) > 1 && jac(o._core, c) >= 0.5));
};
const rank = e => { const i = PRIORITY.indexOf(e.src); return i < 0 ? 99 : i; };
kept.sort((a, b) => rank(a) - rank(b));

const buckets = new Map();
const merged = [];
for (const e of kept) {
  const key = e.kind === 'weekly' ? `w${e.wd}` : e.s;
  const list = buckets.get(key) || [];
  const tt = tokens(e.t), vt = tokens(e.v || '');
  const nt = norm(e.t), c = core(e, vt);
  const beside = e.kind === 'range' ? [-1, 1].flatMap(n => buckets.get(addDays(e.s, n)) || []) : [];
  const twin = list.find(o => {
    if (o.kind !== e.kind && (o.kind === 'weekly' || e.kind === 'weekly')) return false;
    const sameTitle = jac(o._tt, tt) >= 0.5 || (nt.length > 8 && (o._nt.includes(nt) || nt.includes(o._nt)));
    const venueOk = !o._vt.size || !vt.size || jac(o._vt, vt) > 0 || norm(o.v).includes(norm(e.v)) || norm(e.v).includes(norm(o.v));
    return sameTitle && venueOk && (o.kind !== 'range' || o.e === e.e || !o.e || !e.e);
  }) || [...list, ...beside].find(o => sameElsewhere(o, e, c));
  if (twin) {
    if (process.env.SHOW_MERGES) console.log('merged:', twin.t, '|', twin.v, '<-', e.t, '|', e.v, '|', e.s, e.times.join());
    for (const k of ['v', 'addr', 'lat', 'lng', 'price', 'd', 'e', 'tEn', 'lang', 'img']) if ((twin[k] == null || twin[k] === '') && !(k === 'e' && twin.curated)) twin[k] = e[k];
    if (twin.d === e.d && e.dEt) twin.dEt = e.dEt;
    twin.free = twin.free || e.free;
    twin.soldOut = twin.soldOut || e.soldOut;
    twin.times = [...new Set(twin.times.concat(e.times))].sort();
    twin.cat = [...new Set(twin.cat.filter(c => c !== 'other').concat(e.cat.filter(c => c !== 'other')))];
    if (!twin.cat.length) twin.cat = ['other'];
    // Two posts about one night stay one event; other links it came with (tickets) are kept too.
    for (const a of [{ src: e.src, url: e.url }, ...(e.also || [])]) if (a.src !== twin.src && !twin.also.some(b => b.src === a.src)) twin.also.push(a);
    twin.alt = [...new Set([...(twin.alt || []), e.id, ...(e.alt || [])])].filter(id => id !== twin.id);
    drop('duplicate merged');
    continue;
  }
  const item = { ...e, also: [...(e.also || [])], _tt: tt, _vt: vt, _nt: nt, _core: c };
  list.push(item); buckets.set(key, list); merged.push(item);
}

// 4. Write. Short keys keep the file small for phones.
const events = merged.map(({ _tt, _vt, _nt, _core, curated: _c, series, kids, ...e }) => {
  const o = { id: e.id, t: e.t, v: e.v || null, cat: e.cat, kind: e.kind, s: e.s };
  if (e.tEn) o.tEn = e.tEn;
  // Estonian text for entries written in English (hand-checked, permits, Instagram).
  for (const k of ['tEt', 'dEt', 'noteEt']) if (e[k]) o[k] = e[k];
  if (e.low) o.low = 1;
  if (e.adult) o.adult = 1;
  if (e.lang) o.lang = e.lang;
  if (e.e) o.e = e.e;
  if (e.kind === 'weekly') { o.wd = e.wd; o.checked = e.checked; }
  if (e.times.length) o.times = e.times;
  if (e.addr) o.addr = e.addr;
  if (e.lat && e.lng) { o.lat = +(+e.lat).toFixed(5); o.lng = +(+e.lng).toFixed(5); }
  if (e.free) o.free = true;
  if (e.price) o.price = e.price;
  if (e.soldOut) o.soldOut = true;
  if (e.d) o.d = e.d;
  if (e.note) o.note = e.note;
  if (e.img) o.img = e.img;
  o.src = e.src; o.url = e.url;
  if (e.also.length) o.also = e.also;
  if (e.alt?.length) o.alt = e.alt;   // other ids this event has had, so links to them still open it
  return o;
}).sort((a, b) => a.s.localeCompare(b.s) || (a.times?.[0] || '99').localeCompare(b.times?.[0] || '99'));

report.total = events.length;
report.withPicture = events.filter(e => e.img).length;
report.byKind = events.reduce((m, e) => (m[e.kind] = (m[e.kind] || 0) + 1, m), {});
report.byCategory = events.reduce((m, e) => (e.cat.forEach(c => m[c] = (m[c] || 0) + 1), m), {});

// Events that have left the list since the last run stay in past.json for 30 days, so a shared link can say what it was.
const before = (await readJSON(path.join(SITE, 'events.json'), null))?.events || [];
const older = (await readJSON(path.join(SITE, 'past.json'), null))?.events || [];
// A seller sometimes gives the same event a new id (an earlier time slot is over, say). The old id goes along.
const sign = e => [norm(e.t), e.s, norm(e.v || ''), e.kind].join('|'), bySign = new Map(events.map(e => [sign(e), e]));
const byId = new Map(events.flatMap(e => [e.id, ...(e.alt || [])].map(id => [id, e])));
for (const e of before) {
  const same = byId.get(e.id) || bySign.get(sign(e));
  if (!same) continue;
  const ids = [e.id, ...(e.alt || [])].filter(id => id !== same.id && !byId.has(id));
  if (ids.length) { same.alt = [...(same.alt || []), ...ids].slice(-40); ids.forEach(id => byId.set(id, same)); }
}
const listed = new Set(events.flatMap(e => [e.id, ...(e.alt || [])]));
const past = new Map();
for (const e of [...older, ...before.map(({ d, dEt, also, note, noteEt, lat, lng, addr, price, soldOut, low, ...e }) => ({ ...e, gone: today }))])
  if (![e.id, ...(e.alt || [])].some(id => listed.has(id)) && !past.has(e.id) && daysBetween(e.gone, today) <= 30) past.set(e.id, e);
await writeJSON(path.join(SITE, 'past.json'), { events: [...past.values()] }, false);

const { picks, problems } = await weekendPicks(events, today);
report.weekend = { picks: picks.length, problems };
for (const p of problems) console.log(`::warning file=data/weekend.json::${p}`);   // shown on the run's page on GitHub
const sourcesForSite = Object.fromEntries(Object.entries(report.sources).map(([k, v]) => [k, { ok: v.ok, count: v.count }]));
await writeJSON(path.join(SITE, 'events.json'), { generated: report.at, today, sources: sourcesForSite, picks, events }, false);
await writeJSON(path.join(DATA, 'report.json'), report);
console.log(`\n${events.length} events written to site/events.json`, report.dropped);
process.exit(0);   // a source that took too long may still be waiting for an answer
