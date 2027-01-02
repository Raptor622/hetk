// The map tab's canvas: background, pins and grouping. Loaded only when the map is opened.
import * as maplibre from '../vendor/maplibre/maplibre-gl.mjs';
import {icon} from './icons.js';
import {T, events as many, onLang} from './i18n.js';
import {CATS, mainCat, title, venue, where, times} from './core.js';

const COLOR = {land:'#282c33', water:'#14243f', green:'#2b3735', building:'#343a44', edge:'#414955', road:'#454d5a', main:'#586272', big:'#667184', rail:'#4b5462'};
const OLD_TOWN = [24.7452, 59.4372];

// basemap/*.json stores each point relative to the one before it, as whole numbers.
function unpack(a, q){
  const out = []; let x = 0, y = 0;
  for (let i = 0; i < a.length; i += 2){ x += a[i]; y += a[i+1]; out.push([x/q, y/q]); }
  return out;
}
const feature = (type, coordinates, properties = {}) => ({type:'Feature', properties, geometry:{type, coordinates}});
const pack = features => ({type:'geojson', data:{type:'FeatureCollection', features}});

export async function start(el, {onPick, onEmpty}){
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'vendor/maplibre/maplibre-gl.css'; document.head.append(css);
  const base = await fetch('basemap/tallinn.json').then(r => { if (!r.ok) throw new Error('basemap'); return r.json(); });
  const u = a => unpack(a, base.scale);
  const width = (a, b, c) => ['interpolate', ['exponential', 1.6], ['zoom'], 11, a, 14, b, 18, c];
  const road = (id, ranks, color, w, min = 0) => ({id, type:'line', source:'roads', minzoom:min, filter:['in', ['get','k'], ['literal', ranks]], layout:{'line-cap':'round','line-join':'round'}, paint:{'line-color':color, 'line-width':w}});
  const map = new maplibre.Map({
    container: el, center: OLD_TOWN, zoom: 13, minZoom: 10.4, maxZoom: 18, attributionControl: false,
    maxBounds: [[24.50, 59.33], [24.98, 59.53]], dragRotate: false, pitchWithRotate: false, touchPitch: false,
    style: {version: 8, sources: {
      water: pack(base.water.map(p => feature('Polygon', p.map(u)))),
      green: pack(base.green.map(p => feature('Polygon', p.map(u)))),
      roads: pack(base.roads.map(([k, n, l]) => feature('MultiLineString', l.map(u), {k, n}))),
      rail: pack([feature('MultiLineString', base.rail.map(u))]),
      buildings: pack([])
    }, layers: [
      {id:'land', type:'background', paint:{'background-color':COLOR.land}},
      {id:'green', type:'fill', source:'green', paint:{'fill-color':COLOR.green}},
      {id:'water', type:'fill', source:'water', paint:{'fill-color':COLOR.water}},
      {id:'buildings', type:'fill', source:'buildings', minzoom:14, paint:{'fill-color':COLOR.building, 'fill-outline-color':COLOR.edge}},
      {id:'rail', type:'line', source:'rail', minzoom:12, paint:{'line-color':COLOR.rail, 'line-width':1, 'line-dasharray':[4,3]}},
      road('small', [4,5], COLOR.road, width(.3, 1.4, 12), 12.4),
      road('mid', [3], COLOR.road, width(.7, 2.4, 15)),
      road('main', [2], COLOR.main, width(1, 3, 18)),
      road('big', [1], COLOR.big, width(1.4, 4, 22))
    ]}
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  await new Promise((ok, no) => { map.once('load', ok); setTimeout(() => no(new Error('map timed out')), 20000); });
  fetch('basemap/buildings.json').then(r => r.json()).then(b => map.getSource('buildings').setData(
    {type:'FeatureCollection', features:[feature('MultiPolygon', b.buildings.map(a => [unpack(a, b.scale)]))]})).catch(() => {});

  // Area names, shown while zoomed out enough for them to help.
  const major = new Set(['Vanalinn','Kalamaja','Kadriorg','Pirita','Nõmme','Mustamäe','Lasnamäe','Kopli','Ülemiste','Kristiine','Haabersti']);
  const names = base.areas.map(([n, x, y]) => {
    const d = document.createElement('div'); d.className = 'areaname'; if (n === 'Vanalinn') onLang(() => d.textContent = T('Old Town')); else d.textContent = n;
    new maplibre.Marker({element:d, anchor:'center'}).setLngLat([x, y]).addTo(map); d.setAttribute('aria-hidden', 'true'); d.removeAttribute('role');
    return [d, major.has(n)];
  });
  const showNames = () => { const z = map.getZoom(); names.forEach(([d, m]) => d.style.display = z < 15.5 && (m || z >= 13.6) ? '' : 'none'); };

  let spots = [], pins = new Map(), selected = '', here = null, pad = {top:200, bottom:200, left:0, right:0};

  // One pin per place; places that would overlap on screen share one round pin.
  function draw(){
    showNames();
    const groups = [];
    for (const s of spots){
      const p = map.project([s.at[1], s.at[0]]);
      const g = groups.find(g => Math.abs(g.x - p.x) < 48 && Math.abs(g.y - p.y) < 36);
      if (g) g.spots.push(s); else groups.push({x:p.x, y:p.y, spots:[s]});
    }
    const keep = new Map();
    for (const g of groups){
      const events = g.spots.flatMap(s => s.events), one = g.spots.length === 1, e = events[0];
      const sel = g.spots.some(s => s.key === selected);
      const id = g.spots.map(s => s.key).join(' ') + (sel ? '*' : '');
      let m = pins.get(id);
      if (!m){
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'pin' + (one ? '' : ' many') + (sel ? ' sel' : '');
        const t = times(e)[0];
        b.innerHTML = one ? `<span>${icon(mainCat(e))}${events.length > 1 ? '×' + events.length : t && e.kind !== 'range' ? t.replace(/[^\d:]/g, '') + (times(e).length > 1 ? '+' : '') : ''}</span>` : `<span>${events.length}</span>`;
        const at = one ? g.spots[0].at : [0,1].map(i => g.spots.reduce((n, s) => n + s.at[i], 0) / g.spots.length);
        m = new maplibre.Marker({element:b, anchor: one ? 'bottom' : 'center'}).setLngLat([at[1], at[0]]).addTo(map);
        b.setAttribute('aria-label', one ? (events.length > 1 ? T('{e} at {v}', {e: many(events.length), v: venue(e)}) : `${title(e)}, ${CATS[mainCat(e)]}, ${venue(e)}`) : T('{e} close together', {e: many(events.length)}));
        b.addEventListener('click', ev => { ev.stopPropagation(); one ? pick(g.spots[0]) : spread(g.spots); });
      }
      keep.set(id, m);
    }
    pins.forEach((m, id) => keep.has(id) || m.remove());
    pins = keep;
  }
  // The middle of what the panels leave free. An offset, not the map's own padding: that would stay on and add up.
  const middle = () => [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2];
  // onPick lifts the sheet and updates pad, so the pin then centres in the space that is left.
  function pick(s){ selected = s.key; draw(); onPick(s.events, venue(s.events[0])); map.easeTo({center:[s.at[1], s.at[0]], offset:middle()}); }
  function spread(list){
    const b = new maplibre.LngLatBounds(); list.forEach(s => b.extend([s.at[1], s.at[0]]));
    const zoom = map.getZoom();
    const fit = map.cameraForBounds(b, {padding:{top:pad.top+30, bottom:pad.bottom+30, left:pad.left+50, right:50}, maxZoom:17.5});
    // Zooming in further would not pull them apart: show them as a list instead.
    if (zoom >= 17 || !fit){ selected = list[0].key; draw(); return onPick(list.flatMap(s => s.events), T('Close together here')); }
    map.easeTo({center:fit.center, zoom:Math.max(fit.zoom, zoom + 1)});
  }
  map.on('move', () => { if (!draw.wait) draw.wait = requestAnimationFrame(() => { draw.wait = 0; draw(); }); });
  map.on('click', () => { if (selected){ selected = ''; draw(); onEmpty(); } });

  return {
    pad(p){ pad = p; },
    show(events){
      const by = new Map();
      for (const e of events){
        const at = where(e); if (!at) continue;
        const key = at.map(n => n.toFixed(4)).join();
        by.has(key) ? by.get(key).events.push(e) : by.set(key, {key, at, events:[e]});
      }
      spots = [...by.values()]; pins.forEach(m => m.remove()); pins = new Map();
      if (!by.has(selected)) selected = '';
      draw();
    },
    select(e){ const at = where(e), s = at && spots.find(s => s.events.includes(e)); if (!s) return; map.jumpTo({zoom:16}); pick(s); },
    clear(){ selected = ''; draw(); },
    me(a){
      here?.remove(); here = null;
      if (a){ const d = document.createElement('div'); d.className = 'here'; here = new maplibre.Marker({element:d}).setLngLat([a.lng, a.lat]).addTo(map); d.setAttribute('aria-label', T('Your area')); }
    },
    fly(a){ map.easeTo({center:[a.lng, a.lat], zoom:14.5, offset:middle()}); },
    zoom(n){ map.easeTo({zoom: map.getZoom() + n}); },
    centre(){ const r = el.getBoundingClientRect(), [x, y] = middle(), c = map.unproject([r.width / 2 + x, r.height / 2 + y]); return {lat:+c.lat.toFixed(5), lng:+c.lng.toFixed(5)}; },
    resize(){ map.resize(); draw(); }
  };
}
