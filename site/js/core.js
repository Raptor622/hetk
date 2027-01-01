// Data, dates, filters and saved state. No page drawing here.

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
function tallinnNow(){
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
export const fmt = d => `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== today.getFullYear() ? ' ' + d.getFullYear() : ''}`;
export const same = (a, b) => key(a) === key(b);
export const dayName = d => same(d, today) ? 'Today' : same(d, addD(today,1)) ? 'Tomorrow' : `${DAY[d.getDay()]} ${fmt(d)}`;
export const weekend = (() => {
  const wd = today.getDay();
  const fri = addD(today, wd === 0 ? -2 : wd === 6 ? -1 : 5 - wd);
  return [0,1,2].map(i => addD(fri, i)).filter(d => d >= today);
})();

/* ---- what this person keeps, in this browser. Same keys as the first version ---- */
const read = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const me = {
  saved: new Set(read('hetk.saved', [])),
  mine: read('hetk.mine', []),
  likes: read('hetk.likes', null),   // null until they pick or skip
  area: read('hetk.area', null),     // {n, lat, lng}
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
  // Past events go, except saved ones: those stay under "Already over".
  EVENTS = (data.events || []).filter(e => me.saved.has(e.id) || (e.kind === 'weekly' ? !e.e || pd(e.e) >= today : e.kind === 'range' && !e.e || pd(e.e || e.s) >= addD(today, -1)));
  EVENTS.forEach(e => bySlug.set(slug(e), e));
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
export const dist = d => d < 1 ? Math.max(50, Math.round(d * 20) * 50) + ' m' : d.toFixed(1) + ' km';

// The app never shows Russian text. Keep what is written in Latin letters, if that is enough to read.
export const russian = s => /[\u0400-\u04FF]/.test(s || '');
export function latin(s){
  if (!russian(s)) return (s || '').trim();
  const kept = s.replace(/[«"“„(]*[\u0400-\u04FF][\u0400-\u04FF\s\d.,:;!?«»"“”()–—-]*/g, ' / ').split(/\s+[\/|]\s*|\s*[\/|]\s+/).map(x => x.trim()).filter(x => /[a-zà-ž]{3}/i.test(x)).join(' / ');
  return kept.replace(/[^a-zà-ž]/gi, '').length > 5 ? kept : '';
}
export const title = e => latin(e.tEn || e.t) || `${SHORT[mainCat(e)]} event in Russian`;
export const venue = e => latin(e.v) || (e.v ? latin(e.addr) : '') || 'Venue not listed';
export const isTicket = e => TICKETS.includes(e.src);
export const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[“”„«»]/g, '"');
export const long = e => e.kind === 'range';
export const daysLeft = e => Math.round((pd(e.e) - today) / 864e5);
export const times = e => e.times || (e.time ? [e.time] : []);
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
  return hit?.[0] || ['comedy','film'].find(c => e.cat.includes(c)) || (CATS[e.cat[0]] ? e.cat[0] : 'other');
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
function over(e, d){ const t = starts(e, d); return !long(e) && t.length > 0 && t.every(x => x - now < -3*H); }
export const upcoming = e => { const d = next(e); return d && !over(e, d) ? d : null; };

/* ---- filters ---- */
export const newFilter = () => ({q:'', cats:[], free:false, out:false});
export const active = f => f.cats.length + f.free + f.out;
export function pass(e, f){
  if (f.cats.length && !e.cat.some(c => f.cats.includes(c))) return false;
  if (f.free && !e.free) return false;
  if (f.out && e.soldOut) return false;
  if (f.q){
    if (!e._h) Object.defineProperty(e, '_h', {enumerable: false, value: ' ' + fold([e.t, e.tEn, e.v, e.addr, e.d, e.cat.map(c => CATS[c]).join(' ')].filter(Boolean).join(' '))});
    if (!fold(f.q).split(/\s+/).filter(Boolean).every(w => [' ','-','/','"','(','@'].some(p => e._h.includes(p + w)))) return false;
  }
  return true;
}
