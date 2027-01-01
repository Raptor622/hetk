// Screens and taps. Data rules live in core.js, the map in map.js, drawings in covers.js.
import {icon} from './icons.js';
import {cover} from './covers.js';
import * as C from './core.js';
const {CATS, SHORT, me, today, now, addD, pd, fmt, title, venue, on, long, where} = C;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const link = u => /^https?:\/\//i.test(u || '') ? u : null;
const AREAS = [['Old Town',59.4373,24.7452],['City centre',59.4345,24.7573],['Kalamaja',59.4455,24.7346],['Telliskivi',59.4397,24.7300],['Noblessner',59.4512,24.7301],['Port',59.4430,24.7600],['Kadriorg',59.4368,24.7845],['Kopli',59.4569,24.6778],['Kristiine',59.4170,24.7116],['Mustamäe',59.4004,24.6837],['Nõmme',59.3785,24.6841],['Ülemiste',59.4219,24.8096],['Lasnamäe',59.4355,24.8525],['Pirita',59.4699,24.8383],['Haabersti',59.4277,24.6449]];

let ready = false;
const L = Object.assign(C.newFilter(), {when:'any'}), M = Object.assign(C.newFilter(), {slot:'tonight'});
const PAGE = 40; let limit = PAGE, editing = L, picking = [];

/* ---------- words on cards ---------- */
function whenText(e, d){
  if (long(e)){
    if (pd(e.s) > today) return `From ${fmt(pd(e.s))}`;
    return e.e ? `Until ${fmt(pd(e.e))}` : 'Open now';
  }
  d = d || C.next(e) || pd(e.s) || today;
  const t = C.timeText(e);
  const day = C.same(d, today) ? (t && t >= '17' ? 'Tonight' : 'Today') : C.same(d, addD(today,1)) ? 'Tomorrow' : `${C.DOW[d.getDay()]} ${fmt(d)}`;
  return day + (t ? ', ' + t : '');
}
function placeText(e){
  const at = where(e), v = venue(e);
  if (!at) return v + ' · Location not confirmed';
  return me.area ? `${C.dist(C.km(at, [me.area.lat, me.area.lng]))} · ${v}` : v;
}
function tags(e, few){
  const t = [];
  if (e.soldOut) t.push(['gone','Sold out']);
  if (e.free) t.push(['free','Free']); else if (e.price && !e.soldOut) t.push(['', e.price]);
  if (long(e) && e.e && on(e, today)){ const l = C.daysLeft(e); if (l <= 14) t.push(['ends', l === 0 ? 'Last day' : l === 1 ? 'Ends tomorrow' : `${l} days left`]); }
  if (C.isBig(e)) t.push(['big','Big one']);
  if (e.adult) t.push(['','18+']);
  if (e.mine) t.push(['big','Suggested']);
  if (e.lang && e.lang !== 'en') t.push(['', 'In ' + C.LANG[e.lang]]);
  return `<div class="tags">${t.slice(0, few || 9).map(([k, s]) => `<span class="tag ${k}">${esc(s)}</span>`).join('')}</div>`;
}
const heart = e => `<button class="heart" type="button" data-save="${esc(e.id)}" aria-pressed="${me.saved.has(e.id)}" aria-label="Save ${esc(title(e))}">${icon('heart')}</button>`;
const card = (e, d, wide) => `<article class="card${wide ? ' wide' : ''}"><button class="open" type="button" data-id="${esc(e.id)}"><div class="pic">${cover(e, C.mainCat(e))}<span class="when">${esc(whenText(e, d))}</span></div><h3>${esc(title(e))}</h3><p class="meta">${esc(placeText(e))}</p>${tags(e, 3)}</button>${heart(e)}</article>`;
const item = (e, d) => `<article class="item"><button class="open" type="button" data-id="${esc(e.id)}"><div class="pic">${cover(e, C.mainCat(e))}</div><div><div class="on">${esc(whenText(e, d))}</div><h3>${esc(title(e))}</h3><p class="meta">${esc(placeText(e))}</p>${tags(e, 3)}</div></button>${heart(e)}</article>`;
const chip = (attr, label, pressed, ic) => `<button class="chip" type="button" ${attr} aria-pressed="${!!pressed}">${ic ? icon(ic) : ''}${esc(label)}</button>`;
const catChips = (attr, chosen) => Object.entries(CATS).filter(([k]) => k !== 'other').map(([k, n]) => chip(`${attr}="${k}"`, n, chosen.includes(k), k)).join('');

/* ---------- home ---------- */
function drawHome(){
  const h = now.getHours();
  $('hello').textContent = h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  $('openSearch').innerHTML = `${icon('search')}Search events and venues`;
  $('heroSaved').innerHTML = icon('heart');
  const likes = me.likes || [];
  const order = Object.keys(CATS).sort((a, b) => likes.includes(b) - likes.includes(a));
  $('cats').innerHTML = order.filter(k => k !== 'other').map(k => `<button class="cat${likes.includes(k) ? ' liked' : ''}" type="button" data-browse="${k}"><span>${icon(k)}</span>${SHORT[k]}</button>`).join('') + `<button class="cat" type="button" data-browse=""><span>${icon('all')}</span>All</button>`;
  if (!ready) return;

  const good = C.all().filter(e => !e.low);
  const pickOf = (list, sort) => C.once(list.sort(sort));
  const tonight = pickOf(good.filter(e => !long(e) && C.inSlot(e, 'tonight')), C.byFun);
  const seen = new Set(tonight.map(e => e.id));
  const wk = pickOf(good.filter(e => !long(e) && !seen.has(e.id) && C.inSlot(e, 'weekend')), C.byFun);
  const ending = pickOf(good.filter(e => long(e) && e.e && on(e, today) && C.daysLeft(e) <= 14), (a, b) => C.score(b) - C.score(a) || pd(a.e) - pd(b.e));
  const big = pickOf(good.filter(e => C.isBig(e) && pd(e.s) > addD(today, 14) && !e.soldOut), (a, b) => pd(a.s) - pd(b.s));
  const n = C.all().filter(e => C.inSlot(e, 'tonight')).length;
  $('helloSub').textContent = n ? `${n} thing${n === 1 ? '' : 's'} on in Tallinn tonight` : "What's on in Tallinn";

  const strip = (name, hint, list, when, day, wide) => `<section class="strip"><div class="wrap striphead"><div><h2>${esc(name)}</h2>${hint ? `<p>${esc(hint)}</p>` : ''}</div><div class="stripend"><button class="more" type="button" data-when="${when}" aria-label="See all: ${esc(name)}">See all</button>${list.length > 3 ? `<button class="round nudge prev" type="button" data-nudge="-1" aria-label="Back in ${esc(name)}">${icon('next')}</button><button class="round nudge" type="button" data-nudge="1" aria-label="More in ${esc(name)}">${icon('next')}</button>` : ''}</div></div>${list.length ? `<div class="cards scroller">${list.slice(0, 12).map(e => card(e, day(e), wide)).join('')}</div>` : `<div class="wrap"><p class="empty">Nothing listed here right now.</p></div>`}</section>`;
  const sat = C.weekend[0], sun = C.weekend[C.weekend.length - 1];
  let html = '';
  if (!me.likes) html += `<section class="ask"><h2>What are you into?</h2><p>Pick 3 or more and they come first.</p><div class="pickrows scroller">${catChips('data-pick', picking)}</div><div class="row"><button class="btn pri" type="button" id="pickDone" ${picking.length < 3 ? 'disabled' : ''}>Show my picks</button><button class="btn" type="button" id="pickSkip">Skip</button></div></section>`;
  html += strip('Tonight', me.likes?.length ? 'Your interests first' : '', tonight, 'tonight', () => today, true);
  html += strip('This weekend', C.same(sat, sun) ? fmt(sun) : `${fmt(sat)} – ${fmt(sun)}`, wk, 'weekend', e => C.inSlot(e, 'weekend'));
  if (me.area) html += strip('Near you', `Next 7 days, around ${me.area.n}`, near(good), 'near', e => C.upcoming(e));
  else html += `<section class="ask"><h2>Near you</h2><p>Pick your area to see what's close by.</p><button class="btn pri" type="button" data-area>Pick my area</button></section>`;
  html += strip('Ending soon', 'Last chance in the next two weeks', ending, 'ending', () => null);
  if (big.length) html += strip('Big ones to book early', 'Arena shows and festivals already on sale', big, 'big', () => null);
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
  $('listChips').innerHTML = chip('data-filters', n ? `Filters (${n})` : 'Filters', n, 'filter')
    + WHEN.filter(([k]) => k !== 'near' || me.area).map(([k, s]) => chip(`data-when="${k}"`, s, L.when === k)).join('')
    + days.map(d => chip(`data-when="${C.key(d)}"`, `${C.DOW[d.getDay()]} ${fmt(d)}`, L.when === C.key(d))).join('');
  if (!ready) return;
  const pool = C.all().filter(e => C.pass(e, L));
  const groups = [];       // [heading, hint, [[event, day]]]
  const add = (h, hint, list) => list.length && groups.push([h, hint, list]);
  const dayGroups = d => {
    add(C.dayName(d), '', pool.filter(e => !long(e) && on(e, d) && (!C.same(d, today) || C.upcoming(e))).sort(C.byFun).map(e => [e, d]));
    add('Open that day', 'Exhibitions, markets and seasonal things', pool.filter(e => long(e) && on(e, d)).sort(C.byFun).map(e => [e, null]));
  };
  const w = L.when;
  if (w === 'today') dayGroups(today);
  else if (w === 'tomorrow') dayGroups(addD(today, 1));
  else if (/^\d/.test(w)) dayGroups(pd(w));
  else if (w === 'tonight') add('Tonight', '', pool.filter(e => C.inSlot(e, 'tonight')).sort((a, b) => long(a) - long(b) || C.byFun(a, b)).map(e => [e, today]));
  else if (w === 'weekend'){
    C.weekend.forEach(d => add(C.dayName(d), '', pool.filter(e => !long(e) && on(e, d) && (!C.same(d, today) || C.upcoming(e))).sort(C.byFun).map(e => [e, d])));
    add('Open all weekend', '', pool.filter(e => long(e) && C.inSlot(e, 'weekend')).sort(C.byFun).map(e => [e, null]));
  }
  else if (w === 'ending') add('Ending soon', 'In the next three weeks', pool.filter(e => long(e) && e.e && on(e, today) && C.daysLeft(e) <= 21).sort((a, b) => pd(a.e) - pd(b.e)).map(e => [e, null]));
  else if (w === 'near') add(`Around ${me.area?.n}`, 'Next 7 days', me.area ? near(pool).map(e => [e, C.upcoming(e)]) : []);
  else if (w === 'big') add('Big ones to book early', '', pool.filter(e => C.isBig(e) && C.upcoming(e)).sort((a, b) => pd(a.s) - pd(b.s)).map(e => [e, null]));
  else {
    const run = pool.filter(e => long(e) && on(e, today)).sort(C.byFun).map(e => [e, null]);
    const later = pool.filter(e => long(e) && pd(e.s) > today).sort((a, b) => pd(a.s) - pd(b.s)).map(e => [e, null]);
    if (w === 'running'){ add('Open now', 'Exhibitions, markets and seasonal things', run); add('Opening later', '', later); }
    else {
      const by = new Map();
      pool.filter(e => !long(e)).forEach(e => { const d = C.upcoming(e); if (d){ const k = C.key(d); by.has(k) || by.set(k, []); by.get(k).push([e, d]); } });
      [...by.keys()].sort().forEach(k => add(C.dayName(pd(k)), '', by.get(k).sort((a, b) => C.byFun(a[0], b[0]))));
      add('Runs for a while', 'Exhibitions, markets and seasonal things', run.concat(later));
    }
  }
  const total = groups.reduce((s, g) => s + g[2].length, 0);
  let left = limit;
  const html = groups.map(([h, hint, list]) => { const show = list.slice(0, Math.max(0, left)); left -= show.length; return show.length ? `<section class="group"><h2>${esc(h)}</h2>${hint ? `<p>${esc(hint)}</p>` : ''}<div class="items">${show.map(x => item(...x)).join('')}</div></section>` : ''; }).join('');
  const names = L.cats.map(c => CATS[c]).join(', ');
  $('results').innerHTML = `<p class="count" role="status">${total} event${total === 1 ? '' : 's'}${names ? ' in ' + esc(names) : ''}</p>` + (total ? html : nothing(L, w !== 'any'))
    + (total > limit ? `<div class="row"><button class="btn" type="button" id="showMore">Show ${Math.min(PAGE, total - limit)} more</button></div>` : '');
}
const nothing = (f, dated) => `<div class="empty"><b>Nothing matches</b>${f.q ? `No events for "${esc(f.q)}"${dated ? ' on these dates' : ''}.` : 'Try another date or fewer filters.'}<br>${dated ? '<button class="btn" type="button" data-anydate>Search all dates</button>' : C.active(f) || f.q ? '<button class="btn" type="button" data-reset>Clear search and filters</button>' : ''}</div>`;

/* ---------- saved and profile ---------- */
function drawSaved(){
  if (!ready) return;
  const list = C.all().filter(e => me.saved.has(e.id)).map(e => [e, long(e) ? null : C.upcoming(e)]);
  const past = list.filter(([e, d]) => !long(e) && !d), coming = list.filter(x => !past.includes(x)).sort((a, b) => (a[1] || pd(a[0].e) || today) - (b[1] || pd(b[0].e) || today));
  $('savedList').innerHTML = !list.length ? `<div class="empty"><b>Nothing saved yet</b>Tap the heart on any event to keep it here.<br><a class="btn" href="#home">Find something</a></div>`
    : `<div class="items" style="margin-top:14px">${coming.map(x => item(...x)).join('')}</div>` + (past.length ? `<section class="group"><h2>Already over</h2><div class="items">${past.map(([e]) => item(e, pd(e.s))).join('')}</div></section>` : '');
}
const areaChips = () => AREAS.map(a => chip(`data-setarea="${a[0]}"`, a[0], me.area?.n === a[0])).join('') + (me.area && !AREAS.some(a => a[0] === me.area.n) ? chip('data-setarea=""', cap(me.area.n), true) : '');
function drawProfile(){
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
  $('mapChips').innerHTML = chip('data-filters', n ? `Filters (${n})` : 'Filters', n, 'filter') + chip('data-free', 'Free', M.free, 'tag')
    + Object.keys(CATS).filter(k => k !== 'other').sort((a, b) => (me.likes || []).includes(b) - (me.likes || []).includes(a)).map(k => chip(`data-mcat="${k}"`, SHORT[k], M.cats.includes(k), k)).join('');
  if (!ready) return;
  picked = null;
  const list = mapEvents();
  map?.show(list.map(x => x[0]));
  drawSheet(list);
}
function drawSheet(list = mapEvents()){
  const label = {now:'on now', tonight:'tonight', tomorrow:'tomorrow', weekend:'this weekend'}[M.slot];
  const day = new Map(list.map(([e, d]) => [e.id, d]));
  const row = e => item(e, day.get(e.id));
  const credit = '<div class="mapcredit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noopener">Overture Maps</a></div>';
  if (picked){
    $('sheetHead').innerHTML = `${credit}<div><h2>${esc(picked.name)}</h2><p>${picked.events.length} event${picked.events.length === 1 ? '' : 's'} ${label}</p></div><button class="round" type="button" id="unpick" aria-label="Show all events">${icon('x')}</button>`;
    $('sheetList').innerHTML = `<div class="items">${picked.events.map(row).join('')}</div>`;
  } else {
    const placed = list.filter(([e]) => where(e)), lost = list.filter(([e]) => !where(e));
    $('sheetHead').innerHTML = `${credit}<div><h2>${list.length} event${list.length === 1 ? '' : 's'} ${label}</h2>${lost.length ? `<p>${lost.length} not on the map, listed below</p>` : ''}</div>`;
    const max = 60;
    $('sheetList').innerHTML = !list.length ? nothing(M, true) :
      `<div class="items">${placed.slice(0, max).map(([e]) => row(e)).join('')}</div>`
      + (placed.length > max ? `<button class="btn" type="button" data-allslot>See all ${list.length}</button>` : '')
      + (lost.length ? `<section class="group"><h2>Not on the map</h2><p>The exact location isn't confirmed. Check the source.</p><div class="items">${lost.map(([e]) => row(e)).join('')}</div></section>` : '');
  }
  $('sheetList').scrollTop = 0;
}
function sheetSizes(){
  const h = innerHeight, tabs = $('tabs').offsetHeight + 24, top = innerWidth >= 900 ? 190 : document.querySelector('.maptop').offsetHeight + 12;
  const full = Math.max(h - top, 260);
  return {full, y: {full: 0, half: Math.max(0, full - Math.max(tabs + 230, h * .46)), peek: full - tabs - 78}};
}
function setSheet(to = snap){
  snap = to;
  const {full, y} = sheetSizes(), s = $('sheet'), shown = full - y[to];
  s.style.setProperty('--full', full + 'px'); s.style.setProperty('--y', y[to] + 'px');
  $('grip').setAttribute('aria-expanded', to !== 'peek');
  $('sheetList').inert = to === 'peek';
  const wide = innerWidth >= 900;
  $('maptools').style.bottom = wide ? '' : shown + 14 + 'px';
  $('maptools').style.opacity = to === 'full' && !wide ? 0 : 1; $('maptools').inert = to === 'full' && !wide;
  map?.pad(wide ? {top:40, bottom:80, left:440, right:20} : {top: innerHeight - full, bottom: Math.min(shown, innerHeight * .5), left:0, right:0});
}
async function openMap(){
  drawMap(); setSheet();
  if (map) return map.resize();
  mapStarting ??= import('./map.js').then(m => m.start($('canvas'), {
    onPick(events, name){ picked = {events, name}; drawSheet(); setSheet('half'); },
    onEmpty(){ picked = null; drawSheet(); setSheet('peek'); }
  }));
  try { map = await mapStarting; }
  catch (err){ console.error(err); mapStarting = null; toast("The map couldn't load. The list still works."); return setSheet('full'); }
  setSheet(); map.me(me.area); drawMap();
  if (pendingPin){ const e = pendingPin; pendingPin = null; map.select(e); }
}
let pendingPin = null;
function showOnMap(e){
  Object.assign(M, C.newFilter());
  // Pick the slider stop this event falls in; otherwise show it alone.
  const s = ['now','tonight','tomorrow','weekend'].find(k => C.inSlot(e, k));
  if (s) M.slot = s;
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
function drawDetail(e){
  const at = where(e), lang = C.LANG[e.lang], url = link(e.url);
  const s = pd(e.s), en = pd(e.e);
  const date = d => `${C.DAY[d.getDay()]} ${d.getDate()} ${C.MON[d.getMonth()]} ${d.getFullYear()}`;
  const when = e.kind === 'weekly' ? `Every ${C.DAY[e.wd]}${en ? ' until ' + fmt(en) : ''}` : long(e) ? `${s ? date(s) : 'Now'} – ${en ? date(en) : 'ongoing'}` : date(s) + (en && e.e !== e.s ? ' – ' + date(en) : '');
  const street = (e.addr || '').replace(/, Harju ?maa?kond|, Harjumaa.*|, Harju( County)?$/i, '');
  const map_ = at ? `${at[0]},${at[1]}` : encodeURIComponent([e.v, street || 'Tallinn'].filter(Boolean).join(', '));
  const orig = C.latin(e.t);
  const kin = C.all().filter(x => x !== e && !long(x) && x.t === e.t && x.v === e.v && C.upcoming(x)).sort((a, b) => pd(a.s) - pd(b.s));
  const fact = (ic, main, sub) => main ? `<li>${icon(ic)}<div>${main}${sub ? `<small>${sub}</small>` : ''}</div></li>` : '';
  const sources = [{src:e.src, url}].concat(e.also || []).filter(x => link(x.url));
  $('detail').innerHTML = `
    <div class="top">${cover(e, C.mainCat(e))}<button class="round back" type="button" data-shut aria-label="Back">${icon('back')}</button></div>
    <div class="body">
      <h1 id="dTitle">${esc(title(e))}</h1>
      ${orig && orig !== title(e) ? `<p class="orig">Original title: <span lang="et">${esc(orig)}</span></p>` : C.russian(e.t) ? '<p class="orig">The original title is in Russian.</p>' : ''}
      ${tags({...e, lang:null, price:null})}
      <div class="quick">
        <button type="button" data-save="${esc(e.id)}" aria-pressed="${me.saved.has(e.id)}">${icon('heart')}${me.saved.has(e.id) ? 'Saved' : 'Save'}</button>
        <a href="https://www.google.com/maps/${at ? 'dir/?api=1&destination=' : 'search/?api=1&query='}${map_}" target="_blank" rel="noopener">${icon('go')}${at ? 'Directions' : 'Look up'}</a>
        <button type="button" data-onmap="${esc(e.id)}" ${at ? '' : 'disabled'}>${icon('map')}Map</button>
        <button type="button" data-copy="${esc(url || '')}" ${url ? '' : 'disabled'}>${icon('link')}Copy link</button>
      </div>
      <ul class="facts">
        ${fact('cal', esc(when))}
        ${fact('clock', esc(C.timeText(e)) || 'Time not listed')}
        ${fact(at ? 'pin' : 'nopin', esc(venue(e)), [street && esc(street), at ? me.area && `About ${C.dist(C.km(at, [me.area.lat, me.area.lng]))} from ${esc(me.area.n)}` : 'Location not confirmed. Check the source before you go.'].filter(Boolean).join('<br>'))}
        ${fact('money', e.free ? 'Free' : esc(e.price) || 'Price not listed', e.soldOut ? 'Listed as sold out' : '')}
        ${fact('lang', lang ? `${lang} listing` : 'Language not stated', lang && e.lang !== 'en' ? `The event itself is probably in ${lang}` : '')}
        ${fact('tag', esc(e.cat.map(c => CATS[c]).join(', ')))}
      </ul>
      ${kin.length ? `<h2>Other dates</h2><div class="chips scroller dates">${kin.slice(0, 14).map(x => `<button class="chip" type="button" data-id="${esc(x.id)}">${esc(C.DOW[pd(x.s).getDay()])} ${esc(fmt(pd(x.s)))}${C.timeText(x) ? ', ' + esc(C.timeText(x)) : ''}</button>`).join('')}</div>` : ''}
      ${C.russian(e.d) ? '<h2>About</h2><p class="desc">The description is in Russian. You can read it at the source.</p>' : e.d ? `<h2>About</h2><p class="desc" ${e.lang ? `lang="${esc(e.lang)}"` : ''}>${esc(e.d)}</p>` : ''}
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}
      ${e.kind === 'weekly' && e.checked ? `<p class="note">Weekly night, last confirmed ${e.src === 'Instagram' ? 'on Instagram' : "on the venue's own site"} on ${esc(e.checked)}.</p>` : ''}
      ${/AKIS/.test(e.src) ? "<p class=\"note\">Found in the city's public-event permits. Times and details are on the permit page.</p>" : ''}
      ${sources.length ? `<h2>Source${sources.length > 1 ? 's' : ''}</h2><div class="links">${sources.map(x => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.src || 'Website')}${icon('out')}</a>`).join('')}</div>` : ''}
      ${e.mine ? `<div class="row"><button class="btn" type="button" data-del="${esc(e.id)}">Remove my suggestion</button></div>` : ''}
    </div>
    ${url ? `<div class="cta"><a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener">${C.isTicket(e) && !e.soldOut && !e.free ? icon('ticket') + 'Get tickets on ' : icon('out') + 'Open on '}${esc(e.mine ? 'the website' : e.src || 'the source')}</a></div>` : ''}`;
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
  if (h.startsWith('e-') && !ready){ if (!view) show('home'); return; }
  if ($('detail').open) $('detail').close();
  shown = '';
  show(VIEWS[h] ? h : 'home');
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
  $('tabs').innerHTML = [['home','Home','home'],['map','Map','map'],['saved','Saved','heart'],['profile','Profile','user']].map(([k, n, i]) => `<a href="#${k}" ${k === tab ? 'aria-current="page"' : ''}>${icon(i)}${n}</a>`).join('');
}
function go(h){ came = true; if (location.hash.slice(1) !== h) location.hash = h; route(); }
function shut(){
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
  $('areaMore').innerHTML = (view === 'map' && map ? '<button class="btn pri" type="button" id="areaCentre">Use the middle of the map</button>' : '<button class="btn" type="button" id="areaMap">Choose on the map</button>') + (me.area ? '<button class="btn" type="button" id="areaOff">Forget my area</button>' : '');
  $('areaDialog').showModal();
}

/* ---------- taps ---------- */
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return;
  const d = b.dataset, has = k => k in d;
  if (has('save')){
    const id = d.save, was = me.saved.has(id); was ? me.saved.delete(id) : me.saved.add(id); me.keep();
    document.querySelectorAll('[data-save]').forEach(x => { if (x.dataset.save === id){ x.setAttribute('aria-pressed', !was); if (!x.classList.contains('heart')) x.lastChild.textContent = was ? 'Save' : 'Saved'; } });
    if (view === 'saved') drawSaved();
    return toast(was ? 'Removed from saved' : 'Saved');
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
  if (has('like')){ me.likes = flip(me.likes || [], d.like); me.keep(); return b.setAttribute('aria-pressed', me.likes.includes(d.like)); }
  if (has('area')) return openArea();
  if (has('setarea')){ const a = AREAS.find(x => x[0] === d.setarea); return a && setArea({n:a[0], lat:a[1], lng:a[2]}); }
  if (has('nudge')){ const r = b.closest('.strip').querySelector('.cards'); return r.scrollBy({left: d.nudge * r.clientWidth * .7, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); }
  if (has('zoom')) return map?.zoom(+d.zoom);
  if (has('onmap')) return showOnMap(C.byId(d.onmap));
  if (has('copy')) return navigator.clipboard.writeText(d.copy).then(() => toast('Link copied'), () => toast("Couldn't copy. Use the source link below."));
  if (has('del')){ me.mine = me.mine.filter(x => x.id !== d.del); me.saved.delete(d.del); me.keep(); go('profile'); drawProfile(); return toast('Suggestion removed'); }
  switch (b.id){
    case 'openSearch': browse({}); return $('q').focus();
    case 'showMore': limit += PAGE; return drawList();
    case 'pickDone': me.likes = picking.slice(); me.keep(); drawHome(); return scrollTo(0, 0);
    case 'pickSkip': me.likes = []; me.keep(); return drawHome();
    case 'unpick': map?.clear(); picked = null; drawMap(); return setSheet('peek');
    case 'areaCentre': return setArea({n:'your spot on the map', ...map.centre()});
    case 'areaMap': $('areaDialog').close(); go('map'); return toast('Move the map to your spot, then tap the target button');
    case 'areaOff': return setArea(null);
    case 'openAdd': return $('add').showModal();
  }
});
for (const id of ['filters','areaDialog','add']) $(id).addEventListener('click', ev => { if (ev.target.id === id) ev.target.close(); });
let typing; const later = f => { clearTimeout(typing); typing = setTimeout(f, 160); };
$('q').addEventListener('input', () => later(() => { L.q = $('q').value.trim(); limit = PAGE; drawList(); }));
$('mq').addEventListener('input', () => later(() => { M.q = $('mq').value.trim(); drawMap(); }));
$('mq').addEventListener('search', () => setSheet('half'));
$('slot').addEventListener('input', () => { M.slot = C.SLOTS[$('slot').value][0]; drawMap(); });
addEventListener('resize', () => { if (view === 'map'){ setSheet(); map?.resize(); } });

/* ---------- suggest an event ---------- */
$('aC').innerHTML = Object.entries(CATS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
$('aS').value = C.key(today);
$('addForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const g = id => $(id).value.trim(), kind = g('aK'), s = g('aS'), e = g('aE');
  if (e && e < s){ $('aE').setCustomValidity('The end date is before the start'); $('aE').reportValidity(); return; }
  const it = {id:'mine-' + Date.now(), mine:true, t:g('aT'), v:g('aV'), kind, s, e: e || (kind === 'once' ? s : null), times: g('aH') ? [g('aH')] : [], cat:[g('aC')], free:$('aF').checked, url:link(g('aU')), src:'Your suggestion', d:''};
  if (kind === 'weekly') it.wd = pd(s).getDay();
  me.mine.push(it); me.keep();
  ev.target.reset(); $('aS').value = C.key(today); $('add').close(); drawProfile(); toast('Added to your suggestions');
});
$('aE').addEventListener('input', () => $('aE').setCustomValidity(''));

/* ---------- export for Claude's "export data" button, as before ---------- */
addEventListener('claude:export', ev => ev.detail.setRows('#feed', C.all().map(x => ({
  Title:title(x), 'Original title':x.tEn ? x.t : '', Language:C.LANG[x.lang] || '', Venue:x.v, Kind:x.kind, Start:x.s || '', End:x.e || '', Time:C.timeText(x), Price:x.free ? 'Free' : x.price || '', Category:x.cat.map(c => CATS[c]).join(', '), 'Sold out':x.soldOut ? 'yes' : '', Source:x.src, Link:x.url || '', Saved:me.saved.has(x.id) ? 'yes' : ''
}))));

/* ---------- start ---------- */
$('mapSearchIcon').innerHTML = $('listSearchIcon').innerHTML = icon('search');
$('listBack').innerHTML = icon('back');
document.querySelectorAll('.panelhead .round').forEach(b => b.innerHTML = icon('x'));
$('maptools').innerHTML = `<button class="round" type="button" data-zoom="1" aria-label="Zoom in">${icon('plus')}</button><button class="round" type="button" data-zoom="-1" aria-label="Zoom out">${icon('minus')}</button><button class="round" type="button" data-area aria-label="Set my area">${icon('locate')}</button>`;
route();
const SRC = {fienta:'Fienta', piletilevi:'Piletilevi', visittallinn:'Visit Tallinn', piletimaailm:'Piletimaailm', akis:'Tallinn permits', tourismdb:'Visit Estonia data', curated:'Hand-checked', recurring:'Weekly venue nights', instagram:'Instagram'};
C.load().then(() => {
  ready = true;
  const placed = C.EVENTS.filter(where).length;
  $('foot').textContent = `${C.EVENTS.length} events, ${placed} of them on the map. Collected ${new Date(C.info.generated).toLocaleString('en-GB', {dateStyle:'medium', timeStyle:'short', timeZone:'Europe/Tallinn'})} from ${Object.entries(C.info.sources || {}).map(([k, v]) => (SRC[k] || k) + (v.ok ? '' : ' (last good copy)')).join(', ')}.`;
  redraw(); route();
}).catch(err => {
  console.error(err);
  $('feed').innerHTML = $('results').innerHTML = `<p class="empty"><b>Couldn't load the events</b>Check your connection and reload the page.</p>`;
});

// Installable, and opens offline. Only on a real site: previews may not allow it.
if ('serviceWorker' in navigator && !/claude/.test(location.host)) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
