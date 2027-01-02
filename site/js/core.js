// Data, dates, filters and saved state. No page drawing here.

import {T, lang, onLang} from './i18n.js';

// Order is what a 16–30 year old looks for first.
export const CATS = {bar:'Bars & drinks',fest:'Festivals',music:'Concerts & gigs',party:'Nightlife',comedy:'Comedy',market:'Markets & pop-ups',season:'Seasonal',film:'Film',sport:'Sport',food:'Food',art:'Exhibitions',talk:'Talks & workshops',theatre:'Theatre & shows',family:'Family & kids',other:'Other'};
// Short names for the round buttons and pins.
export const SHORT = {bar:'Bars',fest:'Festivals',music:'Concerts',party:'Nightlife',comedy:'Comedy',market:'Markets',season:'Seasonal',film:'Film',sport:'Sport',food:'Food',art:'Art',talk:'Workshops',theatre:'Theatre',family:'Family',other:'Other'};
const FUN = {fest:5,music:5,party:5,bar:4,comedy:4,film:3,sport:3,food:3,market:3,season:3,art:2,talk:1,theatre:1,family:-2,other:0};
export const LANG = {et:'Estonian',ru:'Russian',en:'English'};
const BIG_VENUE = /lauluväljak|song festival grounds|unibet arena|saku suurhall|le coq arena|kadrioru staadion|kalevi keskstaadion|tondiraba (jäähall|ice)/i;
const TICKETS = ['Fienta', 'Piletilevi', 'Piletimaailm'];

/* ---- dates: always Tallinn time, wherever the phone is ---- */
export const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
export const DAY = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
export const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DATES = {
  en: [[...DOW], [...DAY], [...MON]],
  et: [['P','E','T','K','N','R','L'], ['pühapäev','esmaspäev','teisipäev','kolmapäev','neljapäev','reede','laupäev'], ['jaan','veebr','märts','apr','mai','juuni','juuli','aug','sept','okt','nov','dets']]
};
const EN = {cats:{...CATS}, short:{...SHORT}};
export function tallinnNow(){
  const p = {};
  new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Tallinn', hourCycle:'h23', year:'numeric', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'})
    .formatToParts(new Date()).forEach(x => p[x.type] = +x.value);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute);
}
export const now = tallinnNow();
export const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
export const pd = s => { if (!s) return null; const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
export const key = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const fmt = d => `${d.getDate()}${lang === 'et' ? '.' : ''} ${MON[d.getMonth()]}${d.getFullYear() !== today.getFullYear() ? ' ' + d.getFullYear() : ''}`;
export const same = (a, b) => key(a) === key(b);
export const dayName = d => same(d, today) ? T('Today') : same(d, addD(today,1)) ? T('Tomorrow') : lang === 'et' ? `${DAY[d.getDay()][0].toUpperCase()}${DAY[d.getDay()].slice(1)}, ${fmt(d)}` : `${DAY[d.getDay()]} ${fmt(d)}`;
export const friday = (wd => addD(today, wd === 0 ? -2 : wd === 6 ? -1 : 5 - wd))(today.getDay());
export const weekend = [0,1,2].map(i => addD(friday, i)).filter(d => d >= today);

/* ---- what this person keeps, in this browser. Same keys as the first version ---- */
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const list = k => { const v = read(k, []); return Array.isArray(v) ? v : []; };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const me = {
  saved: new Set(list('hetk.saved')),
  mine: list('hetk.mine').filter(e => e?.id && Array.isArray(e.cat)),
  likes: read('hetk.likes', null) && list('hetk.likes'),   // null until they pick or skip
  area: (a => a?.n && a.lat && a.lng ? a : null)(read('hetk.area', null)),   // {n, lat, lng}
  keep(){ write('hetk.saved', [...this.saved]); write('hetk.mine', this.mine); write('hetk.likes', this.likes); write('hetk.area', this.area); }
};

/* ---- events ---- */
export let EVENTS = [];
export let info = {};
let venues = {address:{}, venue:{}, various:[]};
const bySlug = new Map();
export const slug = e => 'e-' + e.id.replace(/[^\w]/g, '-');
export const find = s => bySlug.get(s) || me.mine.find(e => slug(e) === s);
export const byId = id => EVENTS.find(e => e.id === id) || me.mine.find(e => e.id === id);

export async function load(){
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
  // The site still works, without a map position for most events, if venues.json is missing.
  const [data, places] = await Promise.all([get('events.json'), get('venues.json').catch(() => venues)]);
  venues = places; info = data;
  // An event found at two sellers keeps both ids, so old links and saved hearts still reach it.
  for (const e of data.events || []) for (const id of [e.id, ...(e.alt || [])]) bySlug.set(slug({id}), e);
  for (const e of data.events || []) bySlug.set(slug(e), e);
  for (const id of [...me.saved]){ const e = bySlug.get(slug({id})); if (e && e.id !== id){ me.saved.delete(id); me.saved.add(e.id); } }
  // Past events go, except saved ones: those stay under "Already over".
  EVENTS = (data.events || []).filter(e => me.saved.has(e.id) || (e.kind === 'weekly' ? !e.e || pd(e.e) >= today : e.kind === 'range' && !e.e || pd(e.e || e.s) >= addD(today, -1)));
}
// An event that has left the list: what we still know about it, or null. Kept for 30 days.
let past = null;
export async function gone(s){
  past ??= fetch('past.json').then(r => r.ok ? r.json() : {}).then(d => d.events || []).catch(() => { past = null; return []; });
  return (await past).find(e => [e.id, ...(e.alt || [])].some(id => slug({id}) === s)) || null;
}
export const all = () => EVENTS.concat(me.mine);

// [lat, lng], or null when nobody has told us exactly where.
export function where(e){
  if ('_at' in e) return e._at;
  const v = (e.v || '').trim(), a = (e.addr || '').trim();
  const at = (venues.various || []).includes(v) ? null : e.lat ? [e.lat, e.lng] : venues.address[a] || venues.venue[v] || null;
  Object.defineProperty(e, '_at', {value: at, enumerable: false});
  return at;
}
export const km = (a, b) => Math.hypot((a[0]-b[0]) * 111.32, (a[1]-b[1]) * 56.6);
export const dist = d => d < 1 ? Math.max(50, Math.round(d * 20) * 50) + ' m' : d.toFixed(1).replace('.', lang === 'et' ? ',' : '.') + ' km';

// The app never shows Russian text. Keep what is written in Latin letters, if that is enough to read.
export const russian = s => /[\u0400-\u04FF]/.test(s || '');
export function latin(s){
  if (!russian(s)) return (s || '').trim();
  const kept = s.replace(/[«"“„(]*[\u0400-\u04FF][\u0400-\u04FF\s\d.,:;!?«»"“”()–—-]*/g, ' / ').split(/\s+[\/|]\s*|\s*[\/|]\s+/).map(x => x.trim()).filter(x => /[a-zà-ž]{3}/i.test(x)).join(' / ');
  return kept.replace(/[^a-zà-ž]/gi, '').length > 5 ? kept : '';
}
// Estonian readers get the title as the organiser wrote it; Russian ones are shown in English to everyone.
export const title = e => (lang === 'et' ? latin(e.tEt || e.t) || latin(e.tEn) : latin(e.tEn || e.t)) || T('{c} event in Russian', {c: SHORT[mainCat(e)]});
export const about = e => lang === 'et' && e.dEt || e.d;
export const note = e => { const n = lang === 'et' && e.noteEt || e.note; return russian(n) ? '' : n; };
export const price = e => russian(e.price) ? '' : lang === 'et' ? (e.price || '').replace(/^From /, 'Alates ').replace(/(\d)\.(\d)/g, '$1,$2').replace('/ hour', '/ tund') : e.price;
export const venue = e => latin(e.v) || latin(e.addr) || T('Venue not listed');
// The language of the event, as far as the listing tells. Texts written for visitors, by us or a tourist board, say nothing.
const WRITTEN = /^(Curated|Venue website|Instagram|Visit Tallinn|Visit Estonia|Tallinn permits)/;
export const spoken = e => e.lang === 'en' && WRITTEN.test(e.src) ? null : e.lang;
export const isTicket = e => TICKETS.includes(e.src);
export const fold = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[“”„«»]/g, '"');
export const long = e => e.kind === 'range';
export const daysLeft = e => Math.round((pd(e.e) - today) / 864e5);
export const times = e => e.times || (e.time ? [e.time] : []);
// The date in full: "Saturday 2 Jan 2027", "Every Monday", or from and to.
export function dateText(e){
  const s = pd(e.s), en = pd(e.e), up = x => x[0].toUpperCase() + x.slice(1);
  const date = d => lang === 'et' ? `${DAY[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]} ${d.getFullYear()}` : `${DAY[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
  if (e.kind === 'weekly') return T('Every {d}', {d: DAY[e.wd] + (lang !== 'et' ? '' : /v$/.test(DAY[e.wd]) ? 'al' : 'l')}) + (en ? T(' until ') + fmt(en) : '');
  return up(long(e) ? `${s ? date(s) : T('Now')} – ${en ? date(en) : T('ongoing')}` : date(s) + (en && e.e !== e.s ? ' – ' + date(en) : ''));
}
export const timeText = e => { const t = times(e); return t.length > 3 ? t.slice(0,3).join(', ') + ' +' + (t.length-3) : t.join(', '); };
export function on(e, d){
  const s = pd(e.s) || addD(today, -1), en = pd(e.e) || s;
  if (e.kind === 'weekly') return d.getDay() === e.wd && d >= s && (!e.e || d <= en);
  if (long(e) && !e.e) return d >= s;
  return d >= s && d <= en;
}
export function next(e, from = today){
  if (e.kind !== 'weekly'){ const s = pd(e.s) || today; return s > from ? s : on(e, from) ? from : null; }
  for (let i = 0; i < 8; i++){ const d = addD(from > pd(e.s) ? from : pd(e.s), i); if (on(e, d)) return d; }
  return null;
}
export const isBig = e => !long(e) && BIG_VENUE.test(e.v || '') && e.cat.some(c => c === 'music' || c === 'fest' || c === 'sport');
// The one category that picks an event's cover and pin. Titles say it best; then the order given.
const HINTS = [['market', /market|fair\b/i], ['comedy', /comedy|stand-?up/i], ['party', /disco|rave|party|masquerade|\bNYE/i], ['music', /concert|\blive\b|\btour\b|festival/i], ['film', /screening|cinema/i], ['art', /exhibition|museum|gallery/i]];
export const mainCat = e => e._c || Object.defineProperty(e, '_c', {enumerable: false, value: (() => {
  const t = e.tEn || e.t, hit = HINTS.find(([c, re]) => e.cat.includes(c) && re.test(t));
  if (long(e) && e.cat.includes('season') && hit?.[0] !== 'market') return 'season';
  const first = e.cat[0] === 'art' && !long(e) && e.cat.find(c => c !== 'art' && c !== 'season');
  return hit?.[0] || ['comedy','film'].find(c => e.cat.includes(c)) || first || (EN.cats[e.cat[0]] ? e.cat[0] : 'other');
})()})._c;

// How likely this is to be a good night out for a 16–30 year old, plus the person's own interests.
export function score(e){
  const likes = me.likes || [];
  let s = Math.max(...e.cat.map(c => FUN[c] ?? 0));
  s += 6 * Math.min(2, e.cat.filter(c => likes.includes(c)).length);
  if (e.free) s += 1;
  if (long(e) && e.e && daysLeft(e) <= 7) s += 2;
  if (isBig(e)) s += 2;
  if (e.soldOut) s -= 6;
  if (e.cat.includes('family') && !likes.includes('family')) s -= 7;
  if (e.low) s -= 12;
  return s;
}
const clock = e => times(e)[0] || '99';
export const byTime = (a, b) => clock(a).localeCompare(clock(b));
export const byFun = (a, b) => score(b) - score(a) || byTime(a, b);

// The same show listed twice, or on several dates, takes one card.
export function once(list){
  const seen = new Set();
  return list.filter(e => { const k = fold(title(e)) + (long(e) ? '' : '|' + fold(e.v)); return !seen.has(k) && seen.add(k); });
}

/* ---- the time slider: now, tonight, tomorrow, weekend ---- */
export const SLOTS = [['now','Now'],['tonight','Tonight'],['tomorrow','Tomorrow'],['weekend','Weekend']];
const starts = (e, d) => times(e).map(t => { const [h, m] = t.split(':').map(Number); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m || 0); });
const H = 36e5;
const evening = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 17);
const open = e => long(e) && on(e, today);
// Returns the day the event falls on in that slot, or null.
export function inSlot(e, slot){
  if (slot === 'tomorrow') return on(e, addD(today,1)) ? addD(today,1) : null;
  if (slot === 'weekend') return weekend.find(d => on(e, d) && !(same(d, today) && over(e, d))) || null;
  if (slot === 'now'){
    if (long(e)) return open(e) && now.getHours() >= 10 && now.getHours() < 20 ? today : null;
    for (const d of [today, addD(today,-1)])
      if (on(e, d) && starts(e, d).some(t => t - now >= -2*H && t - now <= 2*H)) return d;
    return null;
  }
  // tonight: markets and seasonal things stay open late, exhibitions mostly do not
  if (long(e)) return open(e) && now.getHours() < 21 && e.cat.some(c => ['market','season','fest','food','bar'].includes(c)) ? today : null;
  if (!on(e, today)) return null;
  const t = starts(e, today);
  return !t.length || t.some(x => x >= evening && x - now >= -2*H) ? today : null;
}
export function over(e, d){ const t = starts(e, d); return !long(e) && t.length > 0 && t.every(x => x - now < -3*H); }
// The next time it happens. Once tonight's is over, a weekly night or a run of days moves to its next date.
export const upcoming = e => { let d = next(e); if (d && over(e, d)) d = next(e, addD(d, 1)); return d; };

export const finished = e => long(e) ? !!e.e && pd(e.e) < today : !upcoming(e);

/* ---- five things worth doing this weekend ---- */
// Chosen by hand first (data/weekend.json), then the best-ranked, not five of a kind. Returns [{e, day, why, own}].
export function weekendPicks(n = 5){
  const day = e => inSlot(e, 'weekend'), taken = new Set(), name = e => fold(title(e)), list = [];
  const add = (e, x) => { taken.add(name(e)); list.push({e, day: day(e), ...x}); };
  for (const p of info.picks || []){
    const e = p.w === key(friday) && bySlug.get(slug({id:p.id}));
    if (e && list.length < n && day(e) && !taken.has(name(e))) add(e, {own:true, why: (lang === 'et' ? p.whyEt || p.why : p.why || p.whyEt) || ''});
  }
  const rest = once(all().filter(e => !e.low && !e.adult && !e.mine && !e.soldOut && !long(e) && day(e)).sort(byFun));
  for (const most of [2, 9]) for (const e of rest){
    if (list.length >= n) break;
    if (!taken.has(name(e)) && list.filter(x => mainCat(x.e) === mainCat(e)).length < most && (most > 2 || !list.some(x => x.e.v && x.e.v === e.v))) add(e, {own:false});
  }
  return list;
}

/* ---- filters ---- */
export const newFilter = () => ({q:'', cats:[], free:false, out:false});
export const active = f => f.cats.length + f.free + f.out;
export function pass(e, f){
  if (f.cats.length && !e.cat.some(c => f.cats.includes(c))) return false;
  if (f.free && !e.free) return false;
  if (f.out && e.soldOut) return false;
  if (f.q){
    if (!e._h) Object.defineProperty(e, '_h', {enumerable: false, configurable: true, value: ' ' + fold([e.t, e.tEn, e.tEt, e.v, e.addr, e.d, e.dEt, e.cat.map(c => EN.cats[c] + ' ' + CATS[c]).join(' ')].filter(Boolean).join(' '))});
    if (!fold(f.q).split(/[\s-]+/).filter(Boolean).every(w => [' ','-','/','"','(','@'].some(p => e._h.includes(p + w)))) return false;
  }
  return true;
}


/* ---- language: the lists above are refilled in place when it changes ---- */
const SLOTS_EN = SLOTS.map(s => s[1]);
onLang(() => {
  for (const k in EN.cats){ CATS[k] = T(EN.cats[k]); SHORT[k] = T(EN.short[k]); }
  DATES[lang].forEach((names, i) => names.forEach((n, j) => [DOW, DAY, MON][i][j] = n));
  SLOTS.forEach((s, i) => s[1] = T(SLOTS_EN[i]));
  EVENTS.forEach(e => delete e._h);
});
