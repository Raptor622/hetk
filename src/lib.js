// Shared helpers: polite HTTP, file cache, dates, text cleanup, categories.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = path.join(ROOT, 'data');
export const SITE = path.join(ROOT, 'site');

export const UA = 'Mozilla/5.0 (compatible; HetkCollector/0.1; Tallinn events prototype)';

const lastHit = new Map();
const sleep = ms => new Promise(r => setTimeout(r, ms));

// One request per host at a time, with a gap between them, a timeout and two retries.
export async function get(url, { gap = 700, json = false, tries = 3 } = {}) {
  const host = new URL(url).host;
  for (let i = 1; i <= tries; i++) {
    const wait = (lastHit.get(host) || 0) + gap - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'et,en;q=0.8' },
        signal: AbortSignal.timeout(30000)
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) { const e = new Error(`HTTP ${res.status} ${url}`); e.final = true; throw e; }
      return json ? await res.json() : await res.text();
    } catch (err) {
      if (err.final || i === tries) throw err;
      await sleep(2000 * i);
    }
  }
}

export async function readJSON(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return fallback; }
}
// A file a person writes: says what is wrong instead of passing over it.
export async function readHand(file, ok = Array.isArray) {
  let data;
  try { data = JSON.parse(await fs.readFile(file, 'utf8')); } catch (err) { throw new Error(`${path.relative(ROOT, file)} can't be read: ${err.message}`); }
  if (!ok(data)) throw new Error(`${path.relative(ROOT, file)} must be a list [ … ]`);
  return data;
}
export async function writeJSON(file, data, pretty = true) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(data, null, pretty ? 1 : 0));
}

// Page cache, so pages that rarely change (one event's page) are fetched at most once a week.
export async function cached(url, maxAgeDays = 7, opts = {}) {
  const key = crypto.createHash('sha1').update(url).digest('hex');
  const file = path.join(DATA, 'cache', key + '.json');
  const hit = await readJSON(file, null);
  // Pages saved on one day must not all run out on one day, so each lasts up to two days more or less.
  const days = maxAgeDays + (parseInt(key.slice(0, 4), 16) % 97) / 24 - 2;
  if (hit && Date.now() - hit.at < days * 864e5) return { body: hit.body, fresh: false };
  // An old copy beats losing the event: use it when we may not fetch more now, or the fetch fails.
  if (opts.stop?.()) { if (hit) return { body: hit.body, fresh: false }; throw new Error('no copy of ' + url); }
  let body;
  try { body = await get(url, opts); opts.onFetch?.(true); }
  catch (err) { opts.onFetch?.(false); if (hit) return { body: hit.body, fresh: false }; throw err; }
  await writeJSON(file, { url, at: Date.now(), body }, false);
  return { body, fresh: true };
}

// Dates are kept as local Tallinn calendar dates, YYYY-MM-DD.
export function tallinnToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tallinn' }).format(new Date());
}
export function addDays(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}
export function daysBetween(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
}
// "2027-02-09T20:00:00+02:00" or "2026-12-21T10:00:00" -> {date, time}
export function splitLocal(iso) {
  if (!iso) return { date: null, time: null };
  const m = String(iso).match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/);
  return m ? { date: m[1], time: m[2] && m[2] !== '00:00' ? m[2] : null } : { date: null, time: null };
}
// "20.01.2027" -> "2027-01-20"
export const dmy = s => { const m = String(s).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', rsquo: '’', lsquo: '‘' };
export function decode(s) {
  return String(s ?? '').replace(/&(#x?[0-9a-f]+|[a-z0-9]+);/gi, (all, k) => {
    if (k[0] === '#') { const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : all; }
    return ENT[k.toLowerCase()] ?? all;
  });
}
export function text(html) {
  return decode(String(html ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/p>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
export function short(s, n = 220) {
  s = text(s);
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 30)).replace(/[,.;:\s]+$/, '') + '…';
}

// Normalised title for duplicate detection: lower case, no accents, no punctuation.
export function norm(s) {
  return text(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9а-я]+/g, ' ').trim();
}

export const slugify = s => norm(s).replace(/\s+/g, '-').slice(0, 80);

export const CATS = ['fest', 'music', 'party', 'bar', 'comedy', 'market', 'season', 'film', 'sport', 'food', 'art', 'talk', 'theatre', 'family', 'other'];

// Keyword rules on title + source category names. Used by all sources so categories stay consistent.
const RULES = [
  ['party', /(?<!\p{L})(party|pidu|peod|rave|techno|tekno|disco|disko|afterparty|aftekas|dj|dj-set|club night|klubiöö|klubiõhtu|вечеринк|дискотек)(?!\p{L})|house music/iu],
  ['comedy', /comedy|komöödia|stand-?up|koomik|improv|impro\b|комеди|юмор|стендап/i],
  ['season', /christmas|jõulu|joulu|new year|uusaasta|aastavahetus|advent|рожде|новогод|winter ?wonder|talvevõlu|ice rink|uisupark|uisuväljak/i],
  ['market', /\bmarket|\bturg\b|turg |laat|fair\b|flea|kirbu|ярмарк/i],
  ['music', /concert|kontsert|music|muusika|jazz|choir|koor|opera|ooper|orchestra|orkester|organ|orel|dj\b|gig|band|концерт|acoustic|akustili|k-?pop|superstar|singer|rapper|laulja|(?<!guided |walking )\btour\b|\btuur/i],
  ['theatre', /theat|teater|etendus|lavastus|ballet|ballett|dance|tants|circus|tsirkus|musical|muusikal|cabaret|kabaree|revüü|спектакл|шоу|show/i],
  ['film', /\bfilm|cinema|kino|movie|screening/i],
  ['art', /exhibition|näitus|naitus|museum|muuseum|gallery|galerii|art\b|kunst|photo|foto|выставк/i],
  ['family', /famil|perele|pere |lastele|children|child|kids|laste|beebi|baby|детей|детск|camp|laager/i],
  ['talk', /lecture|loeng|talk|vestlus|workshop|töötuba|meistriklass|masterclass|course|kursus|seminar|conference|konverents|guided tour|walking tour|giidituur|ekskursioon|jalutuskäik|tasting|degustatsioon|quiz|mälumäng|bingo/i],
  ['sport', /sport|championship|meistrivõistlus|match|mäng\b|marathon|maraton|run\b|jooks|hockey|hoki|basketball|korvpall|football|jalgpall|badminton|sulgpall|skating|uisut/i],
  ['food', /food|toit|culinary|kulinaar|restaurant|dinner|õhtusöök|brunch|wine|vein|beer|õlu|bun fest|kukl/i],
  ['fest', /festival(?!\s+grounds)|festivaal|days\b|päevad/i]
];
export function categorize(...hints) {
  const h = hints.filter(Boolean).join(' | ');
  const out = RULES.filter(([, re]) => re.test(h)).map(([c]) => c);
  return out.length ? [...new Set(out)] : ['other'];
}

// Bars, pubs and drinks: by venue type or by what the event is.
const BAR_VENUE = /\b(bar|baar|pub|pubi|kõrts|trahter|tavern|wine ?bar|veinibaar|vinodeli|pruulikoda|brewery|brewing|taproom|tap room|õllebaar|beer|cocktail|kokteil|lounge|heldeke|o'?learys|terminal records)\b/i;
const BAR_EVENT = /tasting|degustatsioon|cocktail|kokteil|(?<!\p{L})(wine|vein|veini|beer|õlu|õlle|quiz|вино)(?!\p{L})|craft beer|õllefest|õllesummer|humalafest|pub quiz|mälumäng|trivia|karaoke|караоке|happy hour|bar crawl|pubcrawl|дегустац/iu;
// Low-signal for a 16–30 audience: work training, support groups, therapy, kids' classes.
// These stay in the data and in search, but sort last and stay out of "For you".
const LOW = /koolitus|training|обучени|seminar|webinar|veebinar|konverents|conference|конференц|summit|forum\b|akadeemia|academy|infotund|infopäev|info session|kursus|course|курс|tugigrupp|support group|hingamisrännak|breathwork|meditat|медитац|mindfulness|tantra|human design|ajurveeda|ayurveda|biodanza|coaching|äri\b|business|бизнес|ettevõt|juhi tööriist|leadership|juhtimise|cosmetolog|косметолог|psühhiaatria|психиатр|трихоскоп|lastele|laste |для детей|kids|children|beebi|baby|toddler|väikelast|aastastele|-aastaste|montessori|laager|лагер|camp\b|mänguhommik|play morning|loovusring|perekool|sünnitus|rasedus|abonement|season ticket|day ticket|päevapilet|pass\b/iu;
export const isLow = (title, cats = []) => LOW.test(title || '') || (cats.length === 1 && cats[0] === 'family');

export function isBar(title, venue) { return BAR_VENUE.test(venue || '') || BAR_EVENT.test(title || ''); }

// Listings that are not events: gift cards, season passes, hobby-group enrolment, offices.
export const NOT_EVENT = /hooajakaart|toetajakaart|all-event pass|gift ?card|kinkekaart|kinkekaardid|подарочн|season ticket|hooaja ?pass|hooajapilet|huviringid|välikontor|eelmüük|presale voucher|voucher|vautšer|sõltuvusest taastumis|time ?slot|sisenemisajaga|ajaslot|museum tickets?|muuseumi pilet|entrance ticket|sissepääsupilet|vip ticket|pakett|package|jõulupak|kinkepilet|gift ticket/i;

// Rough language of a text: 'et', 'en', 'ru', or null when it can't tell (names, one word).
const ET_WORDS = /\b(ja|on|ning|ka|kui|see|mis|oma|kõik|koos|kell|ning|lastele|tasuta|õhtu|näitus|kontsert|etendus|lavastus|töötuba|loeng|laager|talve|jõulu\w*|pere|perele|kogupere|turg|laat|pidu|muuseum|teater|meie|sinu|uus|aasta|kohta|eesti|keeles|osalemine|piletid|algus|toimub|tule|vaata|mängu?|lugu|laulud?|tants\w*|matk|meistriklass|ühine|koolivaheaja|hommik|päev)\b|[õäöü]/gi;
const EN_WORDS = /\b(the|and|is|of|to|with|for|you|your|in|at|this|our|we|will|night|live|show|party|tour|join|come|event|evening|morning|free|tickets?|music|concert|workshop|festival|exhibition|session|class|tasting|christmas|winter|new|year|day|from|by|an|are|be|on)\b/gi;
export function langOf(text) {
  const s = String(text || '');
  const cyr = (s.match(/[\u0400-\u04FF]/g) || []).length;
  const lat = (s.match(/[a-zõäöüšž]/gi) || []).length;
  if (cyr > lat * 0.5 && cyr > 3) return 'ru';
  const et = (s.match(ET_WORDS) || []).length, en = (s.match(EN_WORDS) || []).length;
  if (et === 0 && en === 0) return null;
  if (et > en * 1.2) return 'et';
  if (en > et * 1.2) return 'en';
  return null;
}

export function priceText(n) {
  if (n == null || n === '') return null;
  const v = Number(String(n).replace(',', '.').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(v)) return null;
  return v === 0 ? 'Free' : `From ${v % 1 ? v.toFixed(2) : v} €`;
}

export function inTallinn(...parts) {
  return /tallinn|таллин/i.test(parts.filter(Boolean).join(' '));
}

// Event pictures are shown from the seller's own server, never copied here. Only these two, which we have permission for.
export const picture = u => /^https:\/\/(fienta\.com|www\.piletilevi\.ee)\/[^\s"'<>]+$/.test(u || '') ? u : null;
