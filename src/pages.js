// Runs just before publishing. Writes one small page per event and language, so a link shared in WhatsApp or
// Messenger shows that event's title, date and picture. Opening it goes straight to the event in Hetk.
//   site/e/<event>/  English      site/et/<event>/  Estonian      site/404.html  links whose page is gone
// These are not kept in the repository. A page lives as long as its event, and 30 days after (site/past.json).
import fs from 'node:fs/promises';
import path from 'node:path';
import { SITE, readJSON } from './lib.js';
import { setLang, T } from '../site/js/i18n.js';
import * as C from '../site/js/core.js';

const HOME = 'https://raptor622.github.io/hetk/';
const BASE = (process.env.SITE_URL || HOME).replace(/\/*$/, '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Chat apps don't all read webp, and want a larger picture than the cards use.
const preview = u => u.replace('width=690,format=webp', 'width=1000,format=jpeg').replace('width=690', 'width=1070');

function page(e, lang, slug, over) {
  const title = C.title(e), img = /^https:\/\//.test(e.img || '') ? preview(e.img) : BASE + 'icons/share.jpg';
  const facts = [over && T(over), C.dateText(e), C.timeText(e), C.venue(e), e.free ? T('Free') : C.price(e)].filter(Boolean).join(' · ');
  const dir = lang === 'et' ? 'et' : 'e';
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Hetk</title>
<meta name="description" content="${esc(facts)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Hetk">
<meta property="og:locale" content="${lang === 'et' ? 'et_EE' : 'en_GB'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(facts)}">
<meta property="og:url" content="${esc(BASE + dir + '/' + slug + '/')}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace('../../#e-${slug}')</script>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;font:17px/1.5 system-ui,sans-serif;background:#181b20;color:#f3f5f8;padding:20px}a{color:#d7e5ff}</style>
</head>
<body><h1>${esc(title)}</h1><p>${esc(facts)}</p><p><a href="../../#e-${slug}">${esc(T('Open in Hetk'))}</a></p></body>
</html>
`;
}

const { events } = await readJSON(path.join(SITE, 'events.json'), { events: [] });
if (!events.length) throw new Error('site/events.json has no events');
const past = (await readJSON(path.join(SITE, 'past.json'), { events: [] })).events;
for (const d of ['e', 'et']) await fs.rm(path.join(SITE, d), { recursive: true, force: true });

let n = 0, russian = 0;
for (const lang of ['en', 'et']) {
  setLang(lang);
  const done = new Set();
  const put = async (e, id, over) => {
    const slug = C.slug({ id }).slice(2);
    if (done.has(slug)) return;
    done.add(slug);
    const html = page(e, lang, slug, over), dir = path.join(SITE, lang === 'et' ? 'et' : 'e', slug);
    if (C.russian(html)) { russian++; return; }   // never; the link still works through 404.html
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'index.html'), html);
    n++;
  };
  for (const e of events) await put(e, e.id, C.finished(e) && 'This event is over');
  for (const e of past) await put(e, e.id, C.finished(e) ? 'This event is over' : 'No longer listed');
  for (const e of events) for (const id of e.alt || []) await put(e, id, C.finished(e) && 'This event is over');
}

// GitHub Pages answers every address it doesn't have with 404.html. Old shared links go on to the app, which says the event is over.
await fs.writeFile(path.join(SITE, '404.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hetk</title>
<script>var m = location.pathname.match(/\\/(?:e|et)\\/([\\w-]+)\\/?$/); if (m) location.replace(${JSON.stringify(new URL(BASE).pathname)} + '#e-' + m[1]);</script>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;font:17px/1.5 system-ui,sans-serif;background:#181b20;color:#f3f5f8;padding:20px}a{color:#d7e5ff}</style>
</head>
<body><h1>Hetk</h1><p>This page isn't here. Seda lehte pole.</p><p><a href="${esc(new URL(BASE).pathname)}">What's on in Tallinn / Mis Tallinnas toimub</a></p></body>
</html>
`);
if (BASE !== HOME) {   // the home page's own preview needs the full address too
  const f = path.join(SITE, 'index.html');
  await fs.writeFile(f, (await fs.readFile(f, 'utf8')).replaceAll(HOME, BASE));
}
console.log(`${n} share pages for ${BASE}${russian ? `, ${russian} left out because of Russian text` : ''}`);
