// npm run check        finds broken record links and counts that no longer match the text
// npm run check-links  also opens every outside link (needs internet)
import fs from 'node:fs';
const html = fs.readFileSync('index.html', 'utf8'), data = fs.readFileSync('js/data.js', 'utf8');
const { DISASTERS, LAWS } = new Function(data + ';return { DISASTERS, LAWS }')();
const ids = new Set([...DISASTERS, ...LAWS].map(r => r.id)), problems = [];
const need = (ok, text) => ok || problems.push(text);

for (const [, id] of html.matchAll(/href="#((?:map|pol)-[^"]+)"/g)) need(ids.has(id), `index.html links to a missing record: ${id}`);
for (const [, list] of html.matchAll(/data-at="([^"]+)"/g)) list.split(',').forEach(id => need(ids.has(id), `Chapter map uses a missing record: ${id}`));
for (const l of LAWS) for (const [id] of l.from) need(ids.has(id), `${l.id} points to a missing disaster: ${id}`);
for (const r of [...DISASTERS, ...LAWS]) need(r.src.length, `${r.id} has no source`);
const linked = LAWS.filter(l => l.from.length).length;
need(html.includes(`Of the ${LAWS.length} changes here, ${linked} connect to a disaster`), `Update the pattern text: ${LAWS.length} laws, ${linked} linked`);
need(LAWS.filter(l => l.from.some(f => f[1] === 'direct')).length === 8, 'Update "Only eight were a direct answer"');
need(html.includes(`These ${DISASTERS.length} disasters`), `Update the explorer text: ${DISASTERS.length} disasters`);

const urls = [...new Set((html + data).match(/https:\/\/[^"'<>\s]+/g))];
if (process.argv.includes('--links')) for (const url of urls) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
    // 403 and 429 usually mean the site blocks scripts, not that the page is gone.
    if (!r.ok) console.log([403, 429].includes(r.status) ? 'open by hand' : 'BROKEN', r.status, url);
  } catch (e) { console.log('no answer', url); }
}
console.log(`${DISASTERS.length} disasters, ${LAWS.length} laws, ${urls.length} outside links.`);
console.log(problems.length ? problems.join('\n') : 'No problems found.');
process.exitCode = problems.length ? 1 : 0;
