// Translates new Estonian/Russian event titles to English with Claude.
// Reads data/to-translate.json (written by collect.js), adds results to data/translations.json.
// Needs ANTHROPIC_API_KEY (a GitHub secret in the daily workflow). Without it, does nothing.
import fs from 'node:fs/promises';

const TODO = 'data/to-translate.json';
const DONE = 'data/translations.json';
const BATCH = 80;

if (!process.env.ANTHROPIC_API_KEY) {
  console.log('No ANTHROPIC_API_KEY set: skipping translation.');
  process.exit(0);
}

const todo = JSON.parse(await fs.readFile(TODO, 'utf8').catch(() => '[]'));
const done = JSON.parse(await fs.readFile(DONE, 'utf8').catch(() => '{}'));
const titles = todo.filter(t => !(t in done));
if (!titles.length) { console.log('Nothing to translate.'); process.exit(0); }

const { default: Anthropic } = await import('@anthropic-ai/sdk');
const client = new Anthropic();
const SYSTEM = `You translate event titles from a Tallinn events app into short, natural English.
Keep names of people, bands, venues, brands and festivals as they are; translate everything else.
If a title gives the same name in both Estonian and Russian (separated by "/"), return one English title.
Keep dates and times. Drop emoji. Reply with only a JSON array of strings, one per input title, in the same order.`;

let added = 0;
for (let i = 0; i < titles.length; i += BATCH) {
  const batch = titles.slice(i, i + BATCH);
  try {
    const res = await client.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'low' },
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(batch) }],
    });
    if (res.stop_reason === 'refusal') { console.log('Batch refused, skipping.'); continue; }
    const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
    const out = JSON.parse(json);
    if (!Array.isArray(out) || out.length !== batch.length) { console.log(`Batch ${i}: got ${out.length} titles for ${batch.length}, skipping.`); continue; }
    batch.forEach((t, k) => { if (typeof out[k] === 'string' && out[k].trim()) { done[t] = out[k].trim(); added++; } });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) { console.log('The API key was rejected.'); break; }
    if (err instanceof Anthropic.RateLimitError) { console.log('Rate limited, stopping for today.'); break; }
    if (err instanceof Anthropic.APIError) { console.log(`API error ${err.status}: ${err.message}`); continue; }
    if (err instanceof SyntaxError) { console.log(`Batch ${i}: reply was not valid JSON, skipping.`); continue; }
    throw err;
  }
}

await fs.writeFile(DONE, JSON.stringify(done, null, 1));
console.log(`Translated ${added} of ${titles.length} titles.`);
