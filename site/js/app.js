// Screens and taps. Data rules live in core.js, the map in map.js, drawings in covers.js.
import {icon} from './icons.js';
import {cover} from './covers.js';
import * as C from './core.js';
import {ORGANISERS} from './config.js';
import {T, lang, LANGS, setLang, onLang, translatePage, events} from './i18n.js';
const {CATS, SHORT, me, today, now, addD, pd, fmt, title, venue, on, long, where} = C;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const link = u => /^https?:\/\//i.test(u || '') ? u : null;
const AREAS = [['Old Town',59.4373,24.7452],['City centre',59.4345,24.7573],['Kalamaja',59.4455,24.7346],['Telliskivi',59.4397,24.7300],['Noblessner',59.4512,24.7301],['Port',59.4430,24.7600],['Kadriorg',59.4368,24.7845],['Kopli',59.4569,24.6778],['Kristiine',59.4170,24.7116],['Mustamäe',59.4004,24.6837],['Nõmme',59.3785,24.6841],['Ülemiste',59.4219,24.8096],['Lasnamäe',59.4355,24.8525],['Pirita',59.4699,24.8383],['Haabersti',59.4277,24.6449]];

let ready = false, failed = false;
const sorry = () => `<p class="empty">${T("<b>Couldn't load the events</b>Check your connection and reload the page.")}</p>`;
const L = Object.assign(C.newFilter(), {when:'any'}), M = Object.assign(C.newFilter(), {slot:'tonight'});
const PAGE = 40; let limit = PAGE, editing = L, picking = [];

/* ---------- words on cards ---------- */
function whenText(e, d){
  if (long(e)){
    if (pd(e.s) > today) return T('From {d}', {d: fmt(pd(e.s))});
    return e.e ? T('Until {d}', {d: fmt(pd(e.e))}) : T('Open now');
  }
  d = d || C.upcoming(e) || C.next(e) || pd(e.s) || today;
  const t = C.timeText(e);
  const day = C.same(d, today) ? (t && t >= '17' ? T('Tonight') : T('Today')) : C.same(d, addD(today,1)) ? T('Tomorrow') : `${C.DOW[d.getDay()]} ${fmt(d)}`;
  return day + (t ? ', ' + t : '');
}
function placeText(e){
  const at = where(e), v = venue(e);
  if (!at) return T('{v} · Location not confirmed', {v});
  return me.area ? `${C.dist(C.km(at, [me.area.lat, me.area.lng]))} · ${v}` : v;
}
function tags(e, few){
  const t = [];
  if (e.soldOut) t.push(['gone',T('Sold out')]);
  if (e.free) t.push(['free',T('Free')]); else if (C.price(e) && !e.soldOut) t.push(['', C.price(e)]);
  if (long(e) && e.e && on(e, today)){ const l = C.daysLeft(e); if (l <= 14) t.push(['ends', l === 0 ? T('Last day') : l === 1 ? T('Ends tomorrow') : T('{n} days left', {n: l})]); }
  if (C.isBig(e)) t.push(['big',T('Big one')]);
  if (e.adult) t.push(['','18+']);
  if (e.mine) t.push(['big',T('Suggested')]);
  if (C.LANG[C.spoken(e)] && e.lang !== lang) t.push(['', T('In ' + C.LANG[e.lang])]);
  return `<div class="tags">${t.slice(0, few || 9).map(([k, s]) => `<span class="tag ${k}">${esc(s)}</span>`).join('')}</div>`;
}
const heart = e => `<button class="heart" type="button" data-save="${esc(e.id)}" aria-pressed="${me.saved.has(e.id)}" aria-label="${esc(T('Save {t}', {t: title(e)}))}">${icon('heart')}</button>`;
// The organiser's own picture when the listing has one, from the seller's server; the drawn cover otherwise, or if it doesn't load.
const picture = (e, w) => link(e.img) ? `<img class="cover" src="${esc(e.img.replace('width=690', 'width=' + w))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-cover="${esc(e.id)}">` : cover(e, C.mainCat(e));
document.addEventListener('error', ev => { const id = ev.target.dataset?.cover, e = id && C.byId(id); if (e) ev.target.outerHTML = cover(e, C.mainCat(e)); }, true);
const card = (e, d, wide, more = '') => `<article class="card${wide ? ' wide' : ''}"><button class="open" type="button" data-id="${esc(e.id)}"><div class="pic">${picture(e, 690)}<span class="when">${esc(whenText(e, d))}</span></div><h3>${esc(title(e))}</h3><p class="meta">${esc(placeText(e))}</p>${tags(e, 3)}${more}</button>${heart(e)}</article>`;
const item = (e, d) => `<article class="item"><button class="open" type="button" data-id="${esc(e.id)}"><div class="pic">${picture(e, 400)}</div><div><div class="on">${esc(whenText(e, d))}</div><h3>${esc(title(e))}</h3><p class="meta">${esc(placeText(e))}</p>${tags(e, 3)}</div></button>${heart(e)}</article>`;
const chip = (attr, label, pressed, ic) => `<button class="chip" type="button" ${attr} aria-pressed="${!!pressed}">${ic ? icon(ic) : ''}${esc(label)}</button>`;
const catChips = (attr, chosen) => Object.entries(CATS).filter(([k]) => k !== 'other').map(([k, n]) => chip(`${attr}="${k}"`, n, chosen.includes(k), k)).join('');

/* ---------- home ---------- */
function drawHome(){
  const h = now.getHours();
  $('hello').textContent = T(h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');
  $('openSearch').innerHTML = `${icon('search')}${T('Search events and venues')}`;
  $('heroSaved').innerHTML = icon('heart');
  const likes = me.likes || [];
  const order = Object.keys(CATS).sort((a, b) => likes.includes(b) - likes.includes(a));
  $('cats').innerHTML = order.filter(k => k !== 'other').map(k => `<button class="cat${likes.includes(k) ? ' liked' : ''}" type="button" data-browse="${k}"><span>${icon(k)}</span>${SHORT[k]}</button>`).join('') + `<button class="cat" type="button" data-browse=""><span>${icon('all')}</span>${T('All')}</button>`;
  if (!ready) return;

  const good = C.all().filter(e => !e.low);
  const pickOf = (list, sort) => C.once(list.sort(sort));
  const tonight = pickOf(good.filter(e => !long(e) && C.inSlot(e, 'tonight')), C.byFun);
  const seen = new Set(tonight.map(e => e.id));
  const picks = C.weekendPicks(), own = picks.filter(p => p.own).length, pick = e => picks.find(p => p.e === e);
  const wk = pickOf(good.filter(e => !long(e) && !seen.has(e.id) && !pick(e) && C.inSlot(e, 'weekend')), C.byFun);
  const ending = pickOf(good.filter(e => long(e) && e.e && on(e, today) && C.daysLeft(e) <= 14), (a, b) => C.score(b) - C.score(a) || pd(a.e) - pd(b.e));
  const big = pickOf(good.filter(e => C.isBig(e) && pd(e.s) > addD(today, 14) && !e.soldOut), (a, b) => pd(a.s) - pd(b.s));
  const n = C.all().filter(e => C.inSlot(e, 'tonight')).length;
  $('helloSub').textContent = n === 1 ? T('1 thing on in Tallinn tonight') : n ? T('{n} things on in Tallinn tonight', {n}) : T("What's on in Tallinn");

  const strip = (name, hint, list, when, day, wide, more = () => '') => `<section class="strip"><div class="wrap striphead"><div><h2>${esc(name)}</h2>${hint ? `<p>${esc(hint)}</p>` : ''}</div><div class="stripend"><button class="more" type="button" data-when="${when}" aria-label="${esc(T('See all: {s}', {s: name}))}">${T('See all')}</button>${list.length > 3 ? `<button class="round nudge prev" type="button" data-nudge="-1" aria-label="${esc(T('Back in {s}', {s: name}))}">${icon('next')}</button><button class="round nudge" type="button" data-nudge="1" aria-label="${esc(T('More in {s}', {s: name}))}">${icon('next')}</button>` : ''}</div></div>${list.length ? `<div class="cards scroller">${list.slice(0, 12).map(e => card(e, day(e), wide, more(e))).join('')}</div>` : `<div class="wrap"><p class="empty">${T('Nothing listed here right now.')}</p></div>`}</section>`;
  const sat = C.weekend[0], sun = C.weekend[C.weekend.length - 1];
  let html = '';
  if (!me.likes) html += `<section class="ask"><h2>${T('What are you into?')}</h2><p>${T('Pick 3 or more and they come first.')}</p><div class="pickrows scroller">${catChips('data-pick', picking)}</div><div class="row"><button class="btn pri" type="button" id="pickDone" ${picking.length < 3 ? 'disabled' : ''}>${T('Show my picks')}</button><button class="btn" type="button" id="pickSkip">${T('Skip')}</button></div></section>`;
  if (picks.length) html += strip(picks.length === 1 ? T('1 thing worth doing this weekend') : T('{n} things worth doing this weekend', {n: picks.length}),
    own === picks.length ? T('Hand-picked by Hetk') : own ? T('{n} hand-picked, the rest by ranking', {n: own}) : T("Chosen by ranking from this weekend's events"),
    picks.map(p => p.e), 'weekend', e => pick(e).day, true,
    e => (pick(e).own && own < picks.length ? `<span class="tag big own">${T('Hand-picked')}</span>` : '') + (pick(e).why ? `<p class="why">${esc(pick(e).why)}</p>` : ''));
  html += strip(T('Tonight'), me.likes?.length ? T('Your interests first') : '', tonight, 'tonight', () => today, true);
  html += strip(T('This weekend'), C.same(sat, sun) ? fmt(sun) : `${fmt(sat)} – ${fmt(sun)}`, wk, 'weekend', e => C.inSlot(e, 'weekend'));
  if (me.area) html += strip(T('Near you'), T('Next 7 days, around {a}', {a: T(me.area.n)}), near(good), 'near', e => C.upcoming(e));
  else html += `<section class="ask"><h2>${T('Near you')}</h2><p>${T("Pick your area to see what's close by.")}</p><button class="btn pri" type="button" data-area>${T('Pick my area')}</button></section>`;
  html += strip(T('Ending soon'), T('Last chance in the next two weeks'), ending, 'ending', () => null);
  if (big.length) html += strip(T('Big ones to book early'), T('Arena shows and festivals already on sale'), big, 'big', () => null);
  if (ORGANISERS) html += `<section class="ask"><h2>${T('Organising something?')}</h2><p>${T("Add your event to Hetk. It's free.")}</p><button class="btn" type="button" data-organise>${T('Add your event')}</button></section>`;
  $('feed').innerHTML = html;
}
function near(list){
  const a = [me.area.lat, me.area.lng], end = addD(today, 7);
  return C.once(list.filter(e => { const d = C.upcoming(e); return where(e) && d && d <= end && C.km(where(e), a) < 2.5; })
    .sort((x, y) => (C.km(where(x), a) - C.score(x) * .06) - (C.km(where(y), a) - C.score(y) * .06)));
}

/* ---------- list and search ---------- */
const WHEN = [['any','Any date'],['today','Today'],['tonight','Tonight'],['tomorrow','Tomorrow'],['weekend','Weekend'],['ending','Ending soon'],['running','Long-running'],['near','Near you'],['big','Big ones']];
function drawList(){
  if ($('q').value.trim() !== L.q) $('q').value = L.q;
  const n = C.active(L);
  const days = Array.from({length: 21}, (_, i) => addD(today, i + 2));
  $('listChips').innerHTML = chip('data-filters', n ? T('Filters ({n})', {n}) : T('Filters'), n, 'filter')
    + WHEN.filter(([k]) => k !== 'near' || me.area).map(([k, s]) => chip(`data-when="${k}"`, T(s), L.when === k)).join('')
    + days.map(d => chip(`data-when="${C.key(d)}"`, `${C.DOW[d.getDay()]} ${fmt(d)}`, L.when === C.key(d))).join('');
  if (!ready) return;
  const pool = C.all().filter(e => C.pass(e, L));
  const groups = [];       // [heading, hint, [[event, day]]]
  const add = (h, hint, list) => list.length && groups.push([h, hint, list]);
  const dayGroups = d => {
    add(C.dayName(d), '', pool.filter(e => !long(e) && on(e, d) && !C.over(e, d)).sort(C.byFun).map(e => [e, d]));
    add(T('Open that day'), T('Exhibitions, markets and seasonal things'), pool.filter(e => long(e) && on(e, d)).sort(C.byFun).map(e => [e, null]));
  };
  const w = L.when;
  if (w === 'today') dayGroups(today);
  else if (w === 'tomorrow') dayGroups(addD(today, 1));
  else if (/^\d/.test(w)) dayGroups(pd(w));
  else if (w === 'tonight') add(T('Tonight'), '', pool.filter(e => C.inSlot(e, 'tonight')).sort((a, b) => long(a) - long(b) || C.byFun(a, b)).map(e => [e, today]));
  else if (w === 'weekend'){
    C.weekend.forEach(d => add(C.dayName(d), '', pool.filter(e => !long(e) && on(e, d) && !C.over(e, d)).sort(C.byFun).map(e => [e, d])));
    add(T('Open all weekend'), '', pool.filter(e => long(e) && C.inSlot(e, 'weekend')).sort(C.byFun).map(e => [e, null]));
  }
  else if (w === 'ending') add(T('Ending soon'), T('In the next three weeks'), pool.filter(e => long(e) && e.e && on(e, today) && C.daysLeft(e) <= 21).sort((a, b) => pd(a.e) - pd(b.e)).map(e => [e, null]));
  else if (w === 'near') add(T('Around {a}', {a: T(me.area?.n)}), T('Next 7 days'), me.area ? near(pool).map(e => [e, C.upcoming(e)]) : []);
  else if (w === 'big') add(T('Big ones to book early'), '', pool.filter(e => C.isBig(e) && C.upcoming(e)).sort((a, b) => pd(a.s) - pd(b.s)).map(e => [e, null]));
  else {
    const run = pool.filter(e => long(e) && on(e, today)).sort(C.byFun).map(e => [e, null]);
    const later = pool.filter(e => long(e) && pd(e.s) > today).sort((a, b) => pd(a.s) - pd(b.s)).map(e => [e, null]);
    if (w === 'running'){ add(T('Open now'), T('Exhibitions, markets and seasonal things'), run); add(T('Opening later'), '', later); }
    else {
      const by = new Map();
      pool.filter(e => !long(e)).forEach(e => { const d = C.upcoming(e); if (d){ const k = C.key(d); by.has(k) || by.set(k, []); by.get(k).push([e, d]); } });
      [...by.keys()].sort().forEach(k => add(C.dayName(pd(k)), '', by.get(k).sort((a, b) => C.byFun(a[0], b[0]))));
      add(T('Runs for a while'), T('Exhibitions, markets and seasonal things'), run.concat(later));
    }
  }
  const total = groups.reduce((s, g) => s + g[2].length, 0);
  const found = new Set(groups.flatMap(g => g[2].map(x => x[0].id))).size;   // one event on two days counts once
  let left = limit;
  const html = groups.map(([h, hint, list]) => { const show = list.slice(0, Math.max(0, left)); left -= show.length; return show.length ? `<section class="group"><h2>${esc(h)}</h2>${hint ? `<p>${esc(hint)}</p>` : ''}<div class="items">${show.map(x => item(...x)).join('')}</div></section>` : ''; }).join('');
  const names = L.cats.map(c => CATS[c]).join(', ');
  $('results').innerHTML = `<p class="count" role="status">${names ? T('{e} in {c}', {e: events(found), c: esc(names)}) : events(found)}</p>` + (total ? html : nothing(L, w !== 'any'))
    + (total > limit ? `<div class="row"><button class="btn" type="button" id="showMore">${T('Show {n} more', {n: Math.min(PAGE, total - limit)})}</button></div>` : '');
}
const nothing = (f, dated) => `<div class="empty"><b>${T('Nothing matches')}</b>${f.q ? T(dated ? 'No events for "{q}" on these dates.' : 'No events for "{q}".', {q: esc(f.q)}) : T('Try another date or fewer filters.')}<br>${dated ? `<button class="btn" type="button" data-anydate>${T('Search all dates')}</button>` : C.active(f) || f.q ? `<button class="btn" type="button" data-reset>${T('Clear search and filters')}</button>` : ''}</div>`;

/* ---------- saved and profile ---------- */
function drawSaved(){
  if (failed) return void ($('savedList').innerHTML = sorry());
  if (!ready) return;
  const list = C.all().filter(e => me.saved.has(e.id)).map(e => [e, long(e) ? null : C.upcoming(e)]);
  const past = list.filter(([e, d]) => !long(e) && !d), coming = list.filter(x => !past.includes(x)).sort((a, b) => (a[1] || pd(a[0].e) || today) - (b[1] || pd(b[0].e) || today));
  $('savedList').innerHTML = !list.length ? `<div class="empty"><b>${T('Nothing saved yet')}</b>${T('Tap the heart on any event to keep it here.')}<br><a class="btn" href="#home">${T('Find something')}</a></div>`
    : `<div class="items" style="margin-top:14px">${coming.map(x => item(...x)).join('')}</div>` + (past.length ? `<section class="group"><h2>${T('Already over')}</h2><div class="items">${past.map(([e]) => item(e, pd(e.s))).join('')}</div></section>` : '');
}
const areaChips = () => AREAS.map(a => chip(`data-setarea="${a[0]}"`, T(a[0]), me.area?.n === a[0])).join('') + (me.area && !AREAS.some(a => a[0] === me.area.n) ? chip('data-setarea=""', cap(T(me.area.n)), true) : '');
function drawProfile(){
  $('langs').innerHTML = Object.entries(LANGS).map(([k, n]) => chip(`data-lang="${k}" lang="${k}"`, n, k === lang)).join('');
  $('likes').innerHTML = catChips('data-like', me.likes || []);
  $('areas').innerHTML = areaChips();
  $('mineList').innerHTML = me.mine.length ? `<div class="items" style="margin-top:14px">${me.mine.map(e => item(e)).join('')}</div>` : '';
}

/* ---------- map ---------- */
let map = null, mapStarting = null, picked = null, snap = 'peek';
function mapEvents(){
  return C.all().filter(e => C.pass(e, M)).map(e => [e, C.inSlot(e, M.slot)]).filter(x => x[1])
    .sort((a, b) => a[1] - b[1] || long(a[0]) - long(b[0]) || C.byTime(a[0], b[0]) || C.byFun(a[0], b[0]));
}
function drawMap(){
  if ($('mq').value.trim() !== M.q) $('mq').value = M.q;
  const i = C.SLOTS.findIndex(s => s[0] === M.slot), n = C.active(M);
  $('slot').value = i; $('slot').style.setProperty('--at', i * 33.3 + '%'); $('slot').setAttribute('aria-valuetext', C.SLOTS[i][1]);
  $('stops').innerHTML = C.SLOTS.map(([k, s]) => `<button type="button" data-slot="${k}" aria-pressed="${k === M.slot}">${s}</button>`).join('');
  $('mapChips').innerHTML = chip('data-filters', n ? T('Filters ({n})', {n}) : T('Filters'), n, 'filter') + chip('data-free', T('Free'), M.free, 'tag')
    + Object.keys(CATS).filter(k => k !== 'other').sort((a, b) => (me.likes || []).includes(b) - (me.likes || []).includes(a)).map(k => chip(`data-mcat="${k}"`, SHORT[k], M.cats.includes(k), k)).join('');
  if (failed){ $('sheetHead').innerHTML = ''; $('sheetList').innerHTML = sorry(); return; }
  if (!ready) return;
  picked = null;
  const list = mapEvents();
  map?.show(list.map(x => x[0]));
  drawSheet(list);
}
function drawSheet(list = mapEvents()){
  const label = T({now:'on now', tonight:'tonight', tomorrow:'tomorrow', weekend:'this weekend'}[M.slot]);
  const day = new Map(list.map(([e, d]) => [e.id, d]));
  const row = e => item(e, day.get(e.id));
  const credit = '<div class="mapcredit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps</a></div>';
  if (picked){
    $('sheetHead').innerHTML = `${credit}<div><h2>${esc(picked.name)}</h2><p>${events(picked.events.length)} ${label}</p></div><button class="round" type="button" id="unpick" aria-label="${T('Show all events')}">${icon('x')}</button>`;
    $('sheetList').innerHTML = `<div class="items">${picked.events.map(row).join('')}</div>`;
  } else {
    const placed = list.filter(([e]) => where(e)), lost = list.filter(([e]) => !where(e));
    $('sheetHead').innerHTML = `${credit}<div><h2>${events(list.length)} ${label}</h2>${lost.length ? `<p>${T('{n} not on the map, listed below', {n: lost.length})}</p>` : ''}</div>`;
    const max = 60;
    $('sheetList').innerHTML = !list.length ? nothing(M, true) :
      `<div class="items">${placed.slice(0, max).map(([e]) => row(e)).join('')}</div>`
      + (placed.length > max ? `<button class="btn" type="button" data-allslot>${T('See all {n}', {n: list.length})}</button>` : '')
      + (lost.length ? `<section class="group"><h2>${T('Not on the map')}</h2><p>${T("The exact location isn't confirmed. Check the source.")}</p><div class="items">${lost.map(([e]) => row(e)).join('')}</div></section>` : '');
  }
  $('sheetList').scrollTop = 0;
}
// Phones held sideways get the sheet beside the map, like a computer does.
const flat = () => innerHeight < 500 && innerWidth >= 640, beside = () => innerWidth >= 900 || flat();
function sheetSizes(){
  const h = innerHeight, tabs = flat() ? 0 : $('tabs').offsetHeight + 24, top = innerWidth >= 900 && !flat() ? 190 : document.querySelector('.maptop').offsetHeight + 12;
  const full = Math.max(h - top, flat() ? 200 : 260);
  return {full, y: {full: 0, half: flat() ? 0 : Math.max(0, full - Math.max(tabs + 230, h * .46)), peek: full - tabs - 78}};
}
function setSheet(to = snap){
  snap = to;
  const {full, y} = sheetSizes(), s = $('sheet'), shown = full - y[to];
  s.style.setProperty('--full', full + 'px'); s.style.setProperty('--y', y[to] + 'px');
  $('grip').setAttribute('aria-expanded', to !== 'peek');
  $('sheetList').inert = to === 'peek';
  const wide = beside();
  $('maptools').style.bottom = wide ? '' : shown + 14 + 'px';
  // The round buttons go when there is no room left for them above the sheet.
  const room = wide || innerHeight - shown - 14 - document.querySelector('.maptop').offsetHeight > $('maptools').offsetHeight;
  $('maptools').style.opacity = room ? 1 : 0; $('maptools').inert = !room;
  map?.pad(wide ? {top: flat() ? full < innerHeight ? innerHeight - full : 0 : 40, bottom: flat() ? 0 : 80, left: flat() ? 360 : 440, right:20} : {top: innerHeight - full, bottom: Math.min(shown, innerHeight * .5), left:0, right:0});
}
async function openMap(){
  drawMap(); setSheet();
  if (map) return map.resize();
  mapStarting ??= import('./map.js').then(m => m.start($('canvas'), {
    onPick(events, name){ picked = {events, name}; drawSheet(); setSheet('half'); },
    onEmpty(){ picked = null; drawSheet(); setSheet('peek'); }
  }));
  try { map = await mapStarting; }
  catch (err){ console.error(err); mapStarting = null; toast(T("The map couldn't load. The list still works.")); return setSheet('full'); }
  setSheet(); map.me(me.area); drawMap();
  if (pendingPin){ const e = pendingPin; pendingPin = null; map.select(e); }
}
let pendingPin = null;
function showOnMap(e){
  Object.assign(M, C.newFilter());
  // Pick the slider stop this event falls in; otherwise show it alone.
  const s = [M.slot, 'now','tonight','tomorrow','weekend'].find(k => C.inSlot(e, k));
  if (s) M.slot = s;
  if (view === 'map') drawMap();
  go('map');
  const solo = () => { if (!s) map.show([e]); map.select(e); if (!s){ picked = {events:[e], name:venue(e)}; $('sheetHead').querySelector('p').textContent = whenText(e); } };
  if (map) solo(); else if (s) pendingPin = e; else mapStarting?.then(() => setTimeout(solo, 0)).catch(() => {});
}
{ // pull the sheet up and down
  let y0 = null, from = 0, moved = 0;
  const sheet = $('sheet');
  const down = ev => { if (ev.target.closest('#unpick,a')) return; y0 = ev.clientY; moved = 0; from = sheetSizes().y[snap]; ev.currentTarget.setPointerCapture(ev.pointerId); };
  const move = ev => { if (y0 === null) return; moved = ev.clientY - y0; if (Math.abs(moved) > 4) sheet.classList.add('drag'); sheet.style.setProperty('--y', Math.max(0, from + moved) + 'px'); };
  const up = () => {
    if (y0 === null) return; y0 = null; sheet.classList.remove('drag');
    if (Math.abs(moved) < 6) return setSheet(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek');
    const {y} = sheetSizes(), end = from + moved * 1.4;
    setSheet(Object.keys(y).sort((a, b) => Math.abs(y[a] - end) - Math.abs(y[b] - end))[0]);
  };
  for (const el of [$('grip'), $('sheetHead')]){ el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { y0 = null; sheet.classList.remove('drag'); setSheet(); }); }
  $('grip').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' '){ ev.preventDefault(); setSheet(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'peek'); } });
}

/* ---------- one event ---------- */
const src = s => ['Curated', 'Venue website', 'Visit Estonia (national tourism data)', 'Tallinn permits (AKIS)', 'Tickets', 'Your suggestion', 'Organiser'].includes(s) ? T(s) : s;
const whatsOn = () => `<div class="cta"><button class="btn pri" type="button" data-browse="">${T("See what's on")}</button></div>`;
// A link to an event that is no longer in the list.
async function drawGone(h){
  const e = await C.gone(h).catch(() => null);
  if (location.hash.slice(1) !== h) return;
  const over = !e || C.finished(e);
  $('detail').innerHTML = `
    <div class="top">${e ? picture(e, 1070) : cover({id:h}, 'other')}<button class="round back" type="button" data-shut aria-label="${T('Back')}">${icon('back')}</button></div>
    <div class="body">
      <h1 id="dTitle">${e ? esc(title(e)) : T('This event is over or no longer listed')}</h1>
      ${e ? `<p class="over" role="status">${icon('clock')}${over ? T('This event is over') : T('No longer listed')}</p>` : ''}
      <p class="mute">${!e ? T('Events leave Hetk once they have happened. Here is what comes next.') : over ? '' : T('It may have been cancelled or moved. Check the source.')}</p>
      ${e ? `<ul class="facts"><li>${icon('cal')}<div>${esc(C.dateText(e))}</div></li><li>${icon('pin')}<div>${esc(venue(e))}</div></li></ul>` : ''}
      ${e && link(e.url) ? `<h2>${T('Source')}</h2><div class="links"><a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(src(e.src) || T('Website'))}${icon('out')}</a></div>` : ''}
    </div>${whatsOn()}`;
}
// The address of an event's own page on this site, which shows its title and picture in chat apps.
function shareLink(e){
  const home = new URL('./', location.href), s = C.slug(e);
  return /claude/.test(location.host) ? home.href + '#' + s : home.href + (lang === 'et' ? 'et/' : 'e/') + s.slice(2) + '/';
}
function share(e){
  const url = shareLink(e);
  const show = () => prompt(T('Copy this link'), url);
  const copy = () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast(T('Link copied')), show) : show();
  if (!navigator.share) return copy();
  navigator.share({title: title(e), url}).catch(err => { if (err.name !== 'AbortError') copy(); });
}
function drawDetail(e){
  const at = where(e), tongue = C.LANG[C.spoken(e)], text = C.about(e), url = link(e.url);
  const over = C.finished(e);
  const street = C.latin(e.addr).replace(/, Harju ?maa?kond|, Harjumaa.*|, Harju( County)?$/i, '');
  const map_ = at ? `${at[0]},${at[1]}` : encodeURIComponent([e.v, street || 'Tallinn'].filter(Boolean).join(', '));
  const orig = C.latin(e.t);
  const kin = C.all().filter(x => x !== e && !long(x) && x.t === e.t && x.v === e.v && C.upcoming(x)).map(x => [x, C.upcoming(x)]).sort((a, b) => a[1] - b[1]);
  const fact = (ic, main, sub) => main ? `<li>${icon(ic)}<div>${main}${sub ? `<small>${sub}</small>` : ''}</div></li>` : '';
  const sources = [{src:e.src, url}].concat(e.also || []).filter(x => link(x.url));
  $('detail').innerHTML = `
    <div class="top">${picture(e, 1070)}<button class="round back" type="button" data-shut aria-label="${T('Back')}">${icon('back')}</button></div>
    <div class="body">
      <h1 id="dTitle">${esc(title(e))}</h1>
      ${orig && orig !== title(e) ? `<p class="orig">${T('Original title: {t}', {t: `<span lang="et">${esc(orig)}</span>`})}</p>` : C.russian(e.t) && !orig ? `<p class="orig">${T('The original title is in Russian.')}</p>` : ''}
      ${over ? `<p class="over" role="status">${icon('clock')}${T('This event is over')}</p>` : ''}
      ${tags({...e, lang:null, price:null})}
      <div class="quick">
        <button type="button" data-save="${esc(e.id)}" aria-pressed="${me.saved.has(e.id)}" ${over && !me.saved.has(e.id) ? 'disabled' : ''}>${icon('heart')}${me.saved.has(e.id) ? T('Saved') : T('Save')}</button>
        <a href="https://www.google.com/maps/${at ? 'dir/?api=1&destination=' : 'search/?api=1&query='}${map_}" target="_blank" rel="noopener">${icon('go')}${at ? T('Directions') : T('Look up')}</a>
        <button type="button" data-onmap="${esc(e.id)}" ${at && !over ? '' : 'disabled'}>${icon('map')}${T('Map')}</button>
        <button type="button" data-share="${esc(e.id)}" ${e.mine ? 'disabled' : ''}>${icon('share')}${T('Share')}</button>
      </div>
      <ul class="facts">
        ${fact('cal', esc(C.dateText(e)))}
        ${fact('clock', esc(C.timeText(e)) || T('Time not listed'))}
        ${fact(at ? 'pin' : 'nopin', esc(venue(e)), [street && street !== venue(e) && esc(street), at ? me.area && T('About {d} from {a}', {d: C.dist(C.km(at, [me.area.lat, me.area.lng])), a: esc(T(me.area.n))}) : T('Location not confirmed. Check the source before you go.')].filter(Boolean).join('<br>'))}
        ${fact('money', e.free ? T('Free') : esc(C.price(e)) || T('Price not listed'), e.soldOut ? T('Listed as sold out') : '')}
        ${fact('lang', tongue ? T(tongue + ' listing') : T('Language not stated'), tongue && e.lang !== lang ? T('The event itself is probably in ' + tongue) : '')}
        ${fact('tag', esc(e.cat.map(c => CATS[c]).join(', ')))}
      </ul>
      ${kin.length ? `<h2>${T('Other dates')}</h2><div class="chips scroller dates">${kin.slice(0, 14).map(([x, d]) => `<button class="chip" type="button" data-id="${esc(x.id)}">${esc(C.DOW[d.getDay()])} ${esc(fmt(d))}${C.timeText(x) ? ', ' + esc(C.timeText(x)) : ''}</button>`).join('')}</div>` : ''}
      ${C.russian(text) ? `<h2>${T('About')}</h2><p class="desc">${T('The description is in Russian. You can read it at the source.')}</p>` : text ? `<h2>${T('About')}</h2><p class="desc" ${text !== e.d ? 'lang="et"' : e.lang ? `lang="${esc(e.lang)}"` : ''}>${esc(text)}</p>` : ''}
      ${C.note(e) ? `<p class="note">${esc(C.note(e))}</p>` : ''}
      ${e.kind === 'weekly' && e.checked ? `<p class="note">${T(e.src === 'Instagram' ? 'Weekly night, last confirmed on Instagram on {d}.' : "Weekly night, last confirmed on the venue's own site on {d}.", {d: fmt(pd(e.checked))})}</p>` : ''}
      ${/AKIS/.test(e.src) ? `<p class="note">${T("Found in the city's public-event permits. Times and details are on the permit page.")}</p>` : ''}
      ${e.src === 'Organiser' ? `<p class="note">${T('Added by the organiser.')}</p>` : ''}
      ${sources.length ? `<h2>${T(sources.length > 1 ? 'Sources' : 'Source')}</h2><div class="links">${sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(src(x.src) || T('Website'))}${icon('out')}</a>`).join('')}</div>` : ''}
      ${e.mine ? `<div class="row"><button class="btn" type="button" data-del="${esc(e.id)}">${T('Remove my suggestion')}</button></div>` : ''}
    </div>
    ${over ? whatsOn() : url ? `<div class="cta"><a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener">${C.isTicket(e) && !e.soldOut && !e.free ? icon('ticket') : icon('out')}${esc(T(C.isTicket(e) && !e.soldOut && !e.free ? 'Get tickets on {s}' : 'Open on {s}', {s: e.mine || /^(Curated|Venue website|Organiser)$/.test(e.src) ? T('the website') : src(e.src) || T('the source')}))}</a></div>` : ''}`;
}

/* ---------- moving between screens ---------- */
const VIEWS = {home:drawHome, map:openMap, list:drawList, saved:drawSaved, profile:drawProfile};
let view = '', shown = '', came = false; const scrolls = {};
function route(){
  const h = location.hash.slice(1), e = ready && h.startsWith('e-') ? C.find(h) : null;
  if (e){
    if (!view) show('home');
    if (shown !== h){ drawDetail(e); shown = h; }
    if (!$('detail').open) $('detail').showModal();
    $('detail').scrollTop = 0;
    return;
  }
  if (ready && h.startsWith('e-')){
    if (!view) show('home');
    if (shown !== h){ $('detail').innerHTML = ''; drawGone(h); shown = h; }
    if (!$('detail').open) $('detail').showModal();
    return;
  }
  if (h.startsWith('e-') && !ready){ if (!view) show('home'); return; }
  if ($('detail').open) $('detail').close();
  shown = '';
  show(VIEWS[h] ? h : 'home');
  if (h === 'organisers' && ORGANISERS) openOrganise();
}
function show(v){
  if (v !== view){
    if (view) scrolls[view] = scrollY;
    for (const k in VIEWS) $(k).hidden = k !== v;
    document.body.classList.toggle('mapping', v === 'map');
    view = v; VIEWS[v]();
    scrollTo(0, v === 'list' ? 0 : scrolls[v] || 0);
  }
  const tab = v === 'list' ? 'home' : v;
  $('tabs').innerHTML = [['home','Home','home'],['map','Map','map'],['saved','Saved','heart'],['profile','Profile','user']].map(([k, n, i]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(i)}${T(n)}</a>`).join('');
}
function go(h){ came = true; if (location.hash.slice(1) !== h) location.hash = h; route(); }
let leaving = 0;
function shut(){
  if (Date.now() - leaving < 400) return;   // a double tap goes back once
  leaving = Date.now();
  const h = location.hash;
  if (!came) return go(view || 'home');
  history.back();
  setTimeout(() => { if (location.hash === h) go(view || 'home'); }, 250);
}
addEventListener('hashchange', () => { came = true; route(); });
$('detail').addEventListener('cancel', ev => { ev.preventDefault(); shut(); });
$('detail').addEventListener('click', ev => { if (ev.target.id === 'detail') shut(); });

const redraw = () => VIEWS[view]();
function browse(set){ Object.assign(L, C.newFilter(), {when:'any'}, set); limit = PAGE; if (view === 'list'){ drawList(); scrollTo(0, 0); } else go('list'); }
function toast(m){ const t = $('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2600); ($('detail').open ? $('detail') : document.body).append(t); }

/* ---------- filters ---------- */
function openFilters(){
  editing = view === 'map' ? M : L;
  $('filterCats').innerHTML = catChips('data-fcat', editing.cats); $('fFree').checked = editing.free; $('fOut').checked = editing.out;
  $('filters').showModal();
}
const filtersChanged = () => { limit = PAGE; redraw(); };
$('fFree').addEventListener('change', () => { editing.free = $('fFree').checked; filtersChanged(); });
$('fOut').addEventListener('change', () => { editing.out = $('fOut').checked; filtersChanged(); });
$('filterDone').addEventListener('click', () => $('filters').close());
$('filterClear').addEventListener('click', () => { Object.assign(editing, {cats:[], free:false, out:false}); $('filters').close(); filtersChanged(); });
const flip = (list, k) => list.includes(k) ? list.filter(x => x !== k) : list.concat(k);

/* ---------- area ---------- */
function setArea(a){ me.area = a; me.keep(); map?.me(a); if (a && view === 'map') map?.fly(a); $('areaDialog').close(); if (view === 'map') drawSheet(); else redraw(); }
function openArea(){
  $('areaPick').innerHTML = areaChips();
  $('areaMore').innerHTML = (view === 'map' && map ? `<button class="btn pri" type="button" id="areaCentre">${T('Use the middle of the map')}</button>` : `<button class="btn" type="button" id="areaMap">${T('Choose on the map')}</button>`) + (me.area ? `<button class="btn" type="button" id="areaOff">${T('Forget my area')}</button>` : '');
  $('areaDialog').showModal();
}

/* ---------- taps ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, has = k => k in d;
  if (has('save')){
    const id = d.save, was = me.saved.has(id); was ? me.saved.delete(id) : me.saved.add(id); me.keep();
    document.querySelectorAll('[data-save]').forEach(x => { if (x.dataset.save === id){ x.setAttribute('aria-pressed', !was); if (!x.classList.contains('heart')) x.lastChild.textContent = was ? T('Save') : T('Saved'); } });
    if (view === 'saved') drawSaved();
    return toast(was ? T('Removed from saved') : T('Saved'));
  }
  if (has('id')){ const e = C.byId(d.id); return e && go(C.slug(e)); }
  if (has('shut')) return shut();
  if (has('close')) return b.closest('dialog').close();
  if (has('browse')) return browse({cats: d.browse ? [d.browse] : []});
  if (has('when')){ if (view === 'list'){ L.when = d.when; limit = PAGE; const x = $('listChips').scrollLeft; drawList(); $('listChips').scrollLeft = x; return scrollTo(0, 0); } return browse({when: d.when}); }
  if (has('anydate')) return browse({...(view === 'map' ? M : L), when:'any'});
  if (has('allslot')) return browse({...M, when: M.slot === 'now' ? 'today' : M.slot});
  if (has('reset')) return browse({});
  if (has('back')) return go('home');
  if (has('filters')) return openFilters();
  if (has('fcat')){ editing.cats = flip(editing.cats, d.fcat); b.setAttribute('aria-pressed', editing.cats.includes(d.fcat)); return filtersChanged(); }
  if (has('mcat') || has('free')){ if (has('free')) M.free = !M.free; else M.cats = flip(M.cats, d.mcat); const x = $('mapChips').scrollLeft; drawMap(); $('mapChips').scrollLeft = x; return; }
  if (has('slot')){ M.slot = d.slot; return drawMap(); }
  if (has('pick')){ picking = flip(picking, d.pick); b.setAttribute('aria-pressed', picking.includes(d.pick)); $('pickDone').disabled = picking.length < 3; return; }
  if (has('lang')) return setLang(d.lang);
  if (has('like')){ me.likes = flip(me.likes || [], d.like); me.keep(); return b.setAttribute('aria-pressed', me.likes.includes(d.like)); }
  if (has('organise')) return openOrganise();
  if (has('area')) return openArea();
  if (has('setarea')){ if (me.area && (!d.setarea || d.setarea === me.area.n)) return setArea(null);   // a second tap lets go of it
    const a = AREAS.find(x => x[0] === d.setarea); return a && setArea({n:a[0], lat:a[1], lng:a[2]}); }
  if (has('nudge')){ const r = b.closest('.strip').querySelector('.cards'); return r.scrollBy({left: d.nudge * r.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); }
  if (has('zoom')) return map?.zoom(+d.zoom);
  if (has('onmap')) return showOnMap(C.byId(d.onmap));
  if (has('share')) return share(C.byId(d.share) || C.find(location.hash.slice(1)));
  if (has('del')){ me.mine = me.mine.filter(x => x.id !== d.del); me.saved.delete(d.del); me.keep(); go('profile'); drawProfile(); return toast(T('Suggestion removed')); }
  switch (b.id){
    case 'openSearch': browse({}); return $('q').focus();
    case 'showMore': limit += PAGE; return drawList();
    case 'pickDone': me.likes = picking.slice(); me.keep(); drawHome(); return scrollTo(0, 0);
    case 'pickSkip': me.likes = []; me.keep(); return drawHome();
    case 'unpick': map?.clear(); picked = null; drawMap(); return setSheet('peek');
    case 'areaCentre': return setArea({n:'your spot on the map', ...map.centre()});
    case 'areaMap': $('areaDialog').close(); go('map'); setSheet('peek'); return toast(T('Move the map to your spot, then tap the target button'));
    case 'areaOff': return setArea(null);
    case 'openAdd': return $('add').showModal();
  }
});
// A button that was redrawn by its own tap keeps the keyboard's place.
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.isConnected || document.activeElement !== document.body) return;
  const [k, v] = Object.entries(b.dataset)[0] || [];
  const same = k ? [...document.querySelectorAll(`[data-${k}]`)].find(x => x.dataset[k] === v && x.offsetParent) : b.id && $(b.id);
  (same || (view === 'saved' ? $('savedList').querySelector('button') : null))?.focus({preventScroll:true});
});
// A mouse wheel moves the chip rows sideways.
addEventListener('wheel', ev => {
  const r = ev.target.closest?.('.chips.scroller'); if (!r || ev.deltaX || ev.ctrlKey || r.scrollWidth <= r.clientWidth) return;
  const was = r.scrollLeft; r.scrollLeft += ev.deltaY; if (r.scrollLeft !== was) ev.preventDefault();
}, {passive:false});
for (const id of ['filters','areaDialog']) $(id).addEventListener('click', ev => { if (ev.target.id === id) ev.target.close(); });
let typing; const later = f => { clearTimeout(typing); typing = setTimeout(f, 160); };
$('q').addEventListener('input', () => later(() => { L.q = $('q').value.trim(); limit = PAGE; drawList(); }));
$('mq').addEventListener('input', () => later(() => { M.q = $('mq').value.trim(); drawMap(); }));
$('mq').addEventListener('search', () => setSheet('half'));
$('slot').addEventListener('input', () => { M.slot = C.SLOTS[$('slot').value][0]; drawMap(); });
addEventListener('resize', () => { if (view === 'map'){ setSheet(); map?.resize(); } });

/* ---------- suggest an event ---------- */
$('aS').value = C.key(today);
$('addForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const g = id => $(id).value.trim(), kind = g('aK'), s = g('aS'), e = g('aE');
  const stop = (id, msg) => { $(id).setCustomValidity(T(msg)); $(id).reportValidity(); };
  if (!g('aT')) return stop('aT', 'Write the name');
  if (C.russian(g('aT')) && !C.latin(g('aT'))) return stop('aT', 'Write the name in Latin letters');
  if (!g('aV')) return stop('aV', 'Write the place');
  if (kind !== 'weekly' && (e || (kind === 'once' ? s : '9')) < C.key(today)) return stop(e ? 'aE' : 'aS', 'This date is already over');
  if (e && e < s){ $('aE').setCustomValidity(T('The end date is before the start')); $('aE').reportValidity(); return; }
  const it = {id:'mine-' + Date.now(), mine:true, t:g('aT'), v:g('aV'), kind, s, e: e || (kind === 'once' ? s : null), times: g('aH') ? [g('aH')] : [], cat:[g('aC')], free:$('aF').checked, url:link(g('aU')), src:'Your suggestion', d:''};
  if (kind === 'weekly') it.wd = pd(s).getDay();
  me.mine.push(it); me.keep();
  ev.target.reset(); $('aS').value = C.key(today); $('add').close(); drawProfile(); toast(T('Added to your suggestions'));
});
$('addForm').addEventListener('input', () => ['aT','aV','aS','aE'].forEach(id => $(id).setCustomValidity('')));

/* ---------- organisers: their form goes to a private sheet (docs/organisers.md) ---------- */
function openOrganise(){ $('orgForm').hidden = false; $('orgDone').hidden = true; $('orgError').hidden = true; $('oS').min = C.key(today); if (!$('organise').open) $('organise').showModal(); }
$('organise').addEventListener('close', () => { if (location.hash === '#organisers') history.replaceState(null, '', '#home'); });
$('orgAgain').addEventListener('click', openOrganise);
$('oF').addEventListener('change', () => { $('oP').disabled = $('oF').checked; });
$('orgForm').addEventListener('input', () => { for (const f of $('orgForm').elements) f.setCustomValidity?.(''); $('orgError').hidden = true; });
$('orgForm').addEventListener('submit', async ev => {
  ev.preventDefault();
  const f = ev.target.elements, stop = (name, msg) => { f[name].setCustomValidity(T(msg)); f[name].reportValidity(); };
  const x = Object.fromEntries([...new FormData(ev.target)].map(([k, v]) => [k, v.trim()]));
  Object.assign(x, {free: f.free.checked, agree: f.agree.checked, lang});
  if (!x.title) return stop('title', 'Write the name');
  if (!x.venue) return stop('venue', 'Write the place');
  if (!x.address) return stop('address', 'Write the address');
  if (!x.name) return stop('name', 'Write your name');
  if (x.end && x.end < x.start) return stop('end', 'The end date is before the start');
  if ((x.end || x.start) < C.key(today)) return stop('start', 'This date is already over');
  if (x.url && !/^https:\/\/\S+\.\S+$/.test(x.url)) return stop('url', 'The link must start with https://');
  const fail = why => { $('orgError').textContent = T(f[why] ? 'Check this field and send again' : "It didn't go through. Nothing you wrote is lost. Try again in a moment."); $('orgError').hidden = false; $('orgError').scrollIntoView({block:'center'}); f[why]?.focus(); };
  const b = $('orgSend'); b.disabled = true; b.textContent = T('Sending…');
  try {
    // Sent as plain text, which a browser may send to another site without asking it first.
    const r = await (await fetch(ORGANISERS, {method:'POST', headers:{'content-type':'text/plain;charset=utf-8'}, body:JSON.stringify(x), signal:AbortSignal.timeout(30000)})).json();
    if (!r.ok) return fail(r.why);
    // Name and email stay filled in, for the next one.
    const keep = [x.name, x.email]; ev.target.reset(); [f.name.value, f.email.value] = keep; $('oP').disabled = false;
    $('orgForm').hidden = true; $('orgDone').hidden = false; $('organise').scrollTop = 0;
  } catch { fail(); }
  finally { b.disabled = false; b.textContent = T('Send'); }
});

/* ---------- export for Claude's "export data" button, as before ---------- */
addEventListener('claude:export', ev => ev.detail.setRows('#feed', C.all().map(x => ({
  Title:title(x), 'Original title':x.tEn ? x.t : '', Language:C.LANG[x.lang] || '', Venue:x.v, Kind:x.kind, Start:x.s || '', End:x.e || '', Time:C.timeText(x), Price:x.free ? 'Free' : x.price || '', Category:x.cat.map(c => CATS[c]).join(', '), 'Sold out':x.soldOut ? 'yes' : '', Source:x.src, Link:x.url || '', Saved:me.saved.has(x.id) ? 'yes' : ''
}))));

/* ---------- start ---------- */
$('mapSearchIcon').innerHTML = $('listSearchIcon').innerHTML = icon('search');
$('listBack').innerHTML = icon('back');
document.querySelectorAll('.panelhead .round').forEach(b => b.innerHTML = icon('x'));
const tools = () => $('maptools').innerHTML = `<button class="round" type="button" data-zoom="1" aria-label="${T('Zoom in')}">${icon('plus')}</button><button class="round" type="button" data-zoom="-1" aria-label="${T('Zoom out')}">${icon('minus')}</button><button class="round" type="button" data-area aria-label="${T('Set my area')}">${icon('locate')}</button>`;
// Everything in the page's own text; the screens redraw themselves.
function speak(){
  translatePage(); tools();
  for (const id of ['aC', 'oC']){ const was = $(id).value; $(id).innerHTML = Object.entries(CATS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join(''); if (was) $(id).value = was; }
  $('orgPlace').hidden = !ORGANISERS;
  const other = lang === 'et' ? 'en' : 'et';
  Object.assign($('heroLang'), {textContent: other.toUpperCase(), lang: other, ariaLabel: LANGS[other]}); $('heroLang').dataset.lang = other;
  if (ready) foot();
  if (view){ const v = view, y = scrollY; view = ''; show(v); scrollTo(0, y); }
}
const SRC = {fienta:'Fienta', piletilevi:'Piletilevi', visittallinn:'Visit Tallinn', piletimaailm:'Piletimaailm', akis:'Tallinn permits', tourismdb:'Visit Estonia data', curated:'Hand-checked', recurring:'Weekly venue nights', instagram:'Instagram', organisers:'Organisers'};
C.load().then(() => {
  ready = true;
  foot(); redraw(); route();
}).catch(err => {
  console.error(err);
  failed = true;
  $('feed').innerHTML = $('results').innerHTML = sorry(); redraw();
});
function foot(){
  const placed = C.EVENTS.filter(where).length;
  $('foot').textContent = T('{n} events, {p} of them on the map. Collected {d} from {s}.', {n: C.EVENTS.length, p: placed,
    d: new Date(C.info.generated).toLocaleString(lang === 'et' ? 'et-EE' : 'en-GB', {dateStyle:'medium', timeStyle:'short', timeZone:'Europe/Tallinn'}),
    s: Object.entries(C.info.sources || {}).map(([k, v]) => T(SRC[k] || k) + (v.ok ? '' : T(' (last good copy)'))).join(', ')});
}
onLang(speak);

// Search, filters and the slider survive a reload in the same tab.
try {
  const was = JSON.parse(sessionStorage.getItem('hetk.view')) || {};
  const fit = f => f && typeof f.q === 'string' && Array.isArray(f.cats) ? {q:f.q, cats:f.cats.filter(c => c in CATS), free:!!f.free, out:!!f.out} : {};
  Object.assign(L, fit(was.L)); Object.assign(M, fit(was.M));
  if (WHEN.some(w => w[0] === was.L?.when) && (was.L.when !== 'near' || me.area) || /^\d{4}-\d\d-\d\d$/.test(was.L?.when) && was.L.when >= C.key(today)) L.when = was.L.when;
  if (C.SLOTS.some(s => s[0] === was.M?.slot)) M.slot = was.M.slot;
} catch {}
addEventListener('pagehide', () => { try { sessionStorage.setItem('hetk.view', JSON.stringify({L, M})); } catch {} });
// Left open, "tonight" goes stale: start afresh on a new day, or when someone comes back after half an hour.
const fresh = back => {
  const t = C.tallinnNow(), old = C.key(t) !== C.key(today) || (back && t - now > 18e5);
  if (old && !document.hidden && !['add','organise','filters','areaDialog'].some(id => $(id).open)) location.reload();
};
document.addEventListener('visibilitychange', () => fresh(true));
setInterval(fresh, 60000, false);
route();

// Installable, and opens offline. Only on a real site: previews may not allow it.
if ('serviceWorker' in navigator && !/claude/.test(location.host)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
