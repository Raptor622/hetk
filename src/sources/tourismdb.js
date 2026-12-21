// National tourism information system (the data behind puhkaeestis.ee / visitestonia.com):
// events sheet "Turismiinfosysteem_Syndmused", open data, CC BY 4.0. Published as XLSX only.
// Listing: https://andmed.eesti.ee/datasets/turismitoodete-ja-teenuste-andmed-puhkaeestis.ee-ja-visitestonia.com-eesti-riiklikus-turismiinfosusteemis
// An .xlsx is a zip of XML files; we read the two we need with the system `unzip` (macOS/Linux).
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { UA, decode, short, categorize, dmy } from '../lib.js';

const FILE = 'https://andmed.eesti.ee/api/v2/datasets/fb0052bc-1d2f-42e8-8399-5299ac756832/distribution/ceccca0e-45f7-4b65-8c87-4421282288e7/file';
const run = promisify(execFile);

async function readSheet(xlsxPath) {
  const part = async name => (await run('unzip', ['-p', xlsxPath, name], { maxBuffer: 64 << 20 })).stdout;
  const strings = [...(await part('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map(m => decode([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
  const rows = [...(await part('xl/worksheets/sheet1.xml')).matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map(r => {
    const o = {};
    for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = (c[3] || '').match(/<v>([\s\S]*?)<\/v>/)?.[1];
      o[c[1]] = /t="s"/.test(c[2]) ? strings[+v] : decode(v ?? (c[3] || '').match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? '');
    }
    return o;
  });
  const head = rows.shift() || {};
  return rows.map(r => Object.fromEntries(Object.entries(head).map(([col, name]) => [name.trim(), (r[col] || '').trim()])));
}

export default async function tourismDb() {
  const res = await fetch(FILE, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const tmp = path.join(os.tmpdir(), `hetk-tis-${process.pid}.xlsx`);
  await fs.writeFile(tmp, Buffer.from(await res.arrayBuffer()));
  let rows;
  try { rows = await readSheet(tmp); } finally { await fs.rm(tmp, { force: true }); }

  const out = [];
  for (const r of rows) {
    const addr = r['Objekti aadress'] || '';
    // Must be in Tallinn city, not "Tallinna tänav" somewhere else.
    if (!/(^|,\s*)Tallinn(,|$)/.test(addr)) continue;
    const when = r['Ürituse toimumisaeg'] || '';
    const ds = when.match(/\d{1,2}\.\d{1,2}\.\d{4}/g) || [];
    if (!ds.length) continue;
    const s = dmy(ds[0]), e = ds[1] ? dmy(ds[1]) : null;
    const name = r['Turismiobjekti nimi'];
    if (!name) continue;
    out.push({
      id: `tourismdb:${(name + s).replace(/\W+/g, '').slice(0, 60)}`,
      t: name, v: null,
      addr: addr.replace(/,\s*Harju maakond$/, '').replace(/ linnaosa/, ''),
      cat: categorize(r['Tüüp'], r['Teemaviited'], name),
      s, e: e && e !== s ? e : null, times: [],
      free: false, price: null,
      d: short(r['Turismiobjekti kirjeldus']),
      src: 'Visit Estonia (national tourism data)',
      url: r['Turismiobjekti koduleht'] || r['Broneerimise link'] || r.facebook || 'https://www.visitestonia.com/'
    });
  }
  return out;
}
