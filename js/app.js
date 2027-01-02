// Draws the thread, the maps, the household timeline and the explorer from data.js.
// No libraries and no build step.
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const link = ([text, url]) => `<a href="${esc(url)}">${esc(text)}</a>`;
const disasters = Object.fromEntries(DISASTERS.map(d => [d.id, d]));
const laws = Object.fromEntries(LAWS.map(l => [l.id, l]));
const LINK_TEXT = { direct: 'Direct answer', part: 'One of several causes', after: 'Came after, with older roots' };
const box = l => `<i class="box${l.setback ? ' back' : ''}"></i>`;

/* ---------- Theme ---------- */
const root = document.documentElement;
function setTheme(dark, save) {
  root.dataset.theme = dark ? 'dark' : 'light';
  $('theme').textContent = dark ? 'Light' : 'Dark';
  $('theme').setAttribute('aria-pressed', dark);
  if (save) try { localStorage.setItem('theme', root.dataset.theme); } catch {}
}
let saved = null;
try { saved = localStorage.getItem('theme'); } catch {}
setTheme(saved === 'dark');
$('theme').onclick = () => setTheme(root.dataset.theme !== 'dark', true);

/* ---------- Thread: disasters on the left, laws on the right ---------- */
const threads = LAWS.flatMap(l => l.from.map(([d, kind]) => ({ d, l: l.id, kind })));
const linked = DISASTERS.filter(d => threads.some(t => t.d === d.id));
const size = cost => cost ? Math.max(9, Math.sqrt(cost) * 3.3) : 9;

$('thread-d').innerHTML = linked.map(d =>
  `<button type="button" data-id="${d.id}"><time>${d.year}</time><span>${esc(d.short)}</span><i class="dot-cell"><i class="dot" data-size="${size(d.cost)}"></i></i></button>`).join('');
$('thread-l').innerHTML = LAWS.map(l =>
  `<button type="button" data-id="${l.id}">${box(l)}<time>${l.year}</time><span>${esc(l.name)}</span></button>`).join('');

function drawThreads() {
  const svg = $('thread-svg'), area = svg.getBoundingClientRect(), small = innerWidth <= 860;
  document.querySelectorAll('.dot-cell .dot').forEach(dot => {
    const s = dot.dataset.size * (small ? .55 : 1);
    dot.style.width = dot.style.height = Math.max(7, s) + 'px';
  });
  const middle = id => { const b = document.querySelector(`.thread [data-id="${id}"]`).getBoundingClientRect(); return b.top + b.height / 2 - area.top; };
  const w = area.width;
  svg.innerHTML = threads.map(t => {
    const a = middle(t.d), b = middle(t.l);
    return `<path class="t-${t.kind}" data-d="${t.d}" data-l="${t.l}" d="M2 ${a}C${w * .5} ${a} ${w * .5} ${b} ${w - 8} ${b}"/>`;
  }).join('');
  highlight(picked);
}
let picked = null;
function highlight(id) {
  picked = id;
  const keep = new Set([id]);
  document.querySelectorAll('#thread-svg path').forEach(p => {
    const on = p.dataset.d === id || p.dataset.l === id;
    p.classList.toggle('on', on);
    if (on) { keep.add(p.dataset.d); keep.add(p.dataset.l); }
  });
  $('thread').classList.toggle('pick', !!id);
  document.querySelectorAll('.thread button').forEach(b => b.classList.toggle('on', keep.has(b.dataset.id)));
}
$('thread').onclick = e => { const b = e.target.closest('button'); highlight(b && b.dataset.id !== picked ? b.dataset.id : null); };
const threadWatcher = new ResizeObserver(drawThreads);
threadWatcher.observe($('thread'));

/* ---------- Maps ---------- */
const scaleBar = (x, y, px, text) => `<path class="scale" d="M${x} ${y - 6}V${y}H${x + px}V${y - 6}"/><text class="scale-t" x="${x}" y="${y - 12}">${text}</text>`;
const scales = '<path class="inset" d="M842 614V528H988"/>' + scaleBar(330, 590, 102, '500 km') + scaleBar(178, 590, 35.7, '500 km') + scaleBar(925, 606, 43, '100 km').replace('x="925"', 'x="984" text-anchor="end"');
const shapes = lit => Object.entries(STATES).map(([name, d]) => `<path class="${lit.has(name) ? 'lit' : 'land'}" d="${d}"/>`).join('');
const radius = d => d.cost ? Math.max(6, Math.sqrt(d.cost) * 2.1) : 6;

document.querySelectorAll('.turn figure').forEach(fig => {
  const lit = new Set(fig.dataset.states.split(','));
  const spots = fig.dataset.at.split(',').map(id => disasters[id]);
  fig.innerHTML = `<svg class="map" viewBox="0 0 990 620" role="img" aria-label="Map: ${esc(spots.map(d => `${d.name}, ${d.place}`).join('; '))}">${shapes(lit)}${scales}` +
    spots.map(d => { const [x, y] = d.xy, r = radius(d), left = x > 640;
      const inInset = d.id === 'map-2017-maria';
      return `<circle class="pin" cx="${x}" cy="${y}" r="${r}"/><text x="${inInset ? 984 : left ? x - r - 7 : x + r + 7}" y="${inInset ? 520 : y + 7}" text-anchor="${left ? 'end' : 'start'}">${esc(d.short)}</text>`; }).join('') + '</svg>';
});

/* ---------- One household ---------- */
const MONTHS = 48;
const HOMES = [
  { label: 'Owner with insurance', text: 'Insurance pays first, and other programs subtract whatever it paid. Most home policies do not cover floods, so that takes a separate one.',
    insurance: ['yes', 'Pays first, if the policy covers the cause'], fema: 'Uninsured basics only', sba: 'Up to $500,000 for the house', hud: ['maybe', 'If a gap is left'] },
  { label: 'Owner without insurance', text: 'FEMA pays to make a home safe to live in, which is a long way short of rebuilding it. To go further, an owner can borrow or wait for a grant.',
    insurance: null, fema: 'Up to $46,400 for housing, and $46,400 for other needs', sba: 'Up to $500,000, if credit allows', hud: ['yes', 'Grants, mostly for lower incomes'] },
  { label: 'Renter', text: 'A renter can get rent and money for belongings. Whether the building comes back is the landlord’s decision.',
    insurance: ['maybe', 'Only with a renter’s policy'], fema: 'Rent and other needs', sba: 'Up to $100,000 for belongings', hud: ['maybe', 'Goes to buildings, not to tenants'] },
  { label: 'Family home, no clear deed', text: 'Since 2021 FEMA has accepted a written declaration of ownership. For the later, larger grants, the rule depends on where you live.',
    insurance: null, fema: 'Accepts a written declaration', sba: 'Can count owners without legal title. Larger loans may need collateral', sbaMaybe: true, hud: ['maybe', 'Proof of ownership rules vary by place'] },
];
const bar = (from, to, kind, text) => `<div class="g-bar${kind === 'maybe' ? ' maybe' : ''}" style="left:${from / MONTHS * 100}%;width:${(to - from) / MONTHS * 100}%"><em>${esc(text)}</em></div>`;
const row = (name, note, track) => `<div class="g-row"><div><b>${name}</b><small>${esc(note)}</small></div><div class="g-track">${track}</div></div>`;
function showHome(i) {
  const h = HOMES[i];
  $('who').innerHTML = HOMES.map((x, n) => `<button type="button" data-n="${n}" aria-pressed="${n === i}">${x.label}</button>`).join('');
  $('who-text').textContent = h.text;
  $('gantt').innerHTML =
    row('Insurance', h.insurance ? h.insurance[1] : 'No policy, no payment', h.insurance ? bar(0, 3, h.insurance[0], 'First 3 months') : '<span class="g-none">Nothing</span>') +
    row('FEMA', h.fema, bar(0, 18, 'yes', 'Ends at month 18')) +
    row('SBA loan', h.sba, bar(1, 6, h.sbaMaybe ? 'maybe' : 'yes', 'A debt, repaid over up to 30 years')) +
    row('The gap', 'Illustration: after FEMA’s limit, before the average finish', `<div class="g-gap" style="left:${18 / MONTHS * 100}%;width:${(46 - 18) / MONTHS * 100}%">About 28 months</div>`) +
    row('HUD grants', h.hud[1], bar(16, 46, h.hud[0], '')) +
    `<div class="g-row g-axis"><div></div><div class="g-track">${[0, 12, 18, 24, 36, 48].map(m => `<span style="left:${m / MONTHS * 100}%">${m === 0 ? 'Declared' : m === 48 ? 'Month 48' : m}</span>`).join('')}</div></div>`;
}
$('who').onclick = e => { const b = e.target.closest('button'); if (b) { showHome(+b.dataset.n); $('who').children[b.dataset.n].focus(); } };
showHome(1);

/* ---------- Explorer ---------- */
let current = 'map-2005-katrina';
const all = [...DISASTERS.map(d => ({ ...d, kind: 'd' })), ...LAWS.map(l => ({ ...l, kind: 'l' }))];
all.forEach(r => { r.words = [r.year, r.name, r.place, r.type, r.cite, r.story, r.homes, r.what, r.open, ...(r.states || [])].join(' ').toLowerCase(); });

function matches() {
  const words = $('q').value.toLowerCase().split(/\s+/).filter(Boolean), kind = $('kind').value, sort = $('sort').value;
  const found = all.filter(r => (kind === 'all' || r.kind === kind) && words.every(w => r.words.includes(w)));
  const cost = r => r.cost || 0;
  return found.sort((a, b) => sort === 'cost' ? cost(b) - cost(a) || a.year - b.year : (a.year - b.year) * (sort === 'new' ? -1 : 1));
}
function drawExplorer() {
  const rows = matches(), shown = rows.filter(r => r.kind === 'd');
  const n = shown.length, m = rows.length - n;
  $('count').textContent = rows.length ? `${n} ${n === 1 ? 'disaster' : 'disasters'}, ${m} ${m === 1 ? 'law or rule' : 'laws and rules'}` : 'Nothing matches. Try a state, a year or a hazard.';
  $('list').innerHTML = rows.map(r => `<li><button type="button" data-id="${r.id}" aria-current="${r.id === current}"><span>${r.year}</span>${r.kind === 'd' ? '<i class="dot"></i>' : box(r)}<span>${esc(r.name)}</span><small>${esc(r.kind === 'd' ? r.type : r.kind === 'l' ? 'Law or rule' : '')}</small></button></li>`).join('');
  const lit = new Set(disasters[current] ? disasters[current].states : (laws[current].from || []).flatMap(([d]) => disasters[d].states));
  const near = new Set(disasters[current] ? [current] : laws[current].from.map(f => f[0]));
  const names = new Set(['map-2005-katrina', 'map-2017-harvey', 'map-2017-maria', 'map-2025-la-fires', 'map-2012-sandy', 'map-1993-midwest', 'map-1964-alaska', 'map-2023-maui', 'map-2024-helene', ...near]);
  $('bigmap').innerHTML = `<svg class="map" viewBox="0 0 990 620" role="group" aria-label="Map of disasters. Circles are sized by damage. Every item is also in the list below.">${shapes(lit)}${scales}` +
    [...shown].sort((a, b) => near.has(a.id) - near.has(b.id) || (b.cost || 0) - (a.cost || 0)).map(d => `<circle class="pin${near.has(d.id) ? ' on' : ''}" data-id="${d.id}" tabindex="0" role="button" aria-label="${esc(d.name)}, ${d.year}" cx="${d.xy[0]}" cy="${d.xy[1]}" r="${radius(d)}"><title>${esc(d.name)}, ${d.year}. ${esc(d.costText)}</title></circle>`).join('') +
    shown.filter(d => names.has(d.id)).map(d => { const [x, y] = d.xy, r = radius(d), left = x > 640, inset = d.id === 'map-2017-maria'; return `<text pointer-events="none" x="${inset ? 984 : left ? x - r - 5 : x + r + 5}" y="${inset ? 521 : y + 5}" text-anchor="${left ? 'end' : 'start'}">${esc(d.short)}</text>`; }).join('') + '</svg>';
}
function drawDetail() {
  const d = disasters[current], l = laws[current];
  const sources = `<h4>Sources</h4><ul>${(d || l).src.map(s => `<li>${link(s)}</li>`).join('')}</ul><button type="button" id="copy">Copy link to this record</button>`;
  if (d) {
    const led = threads.filter(t => t.d === d.id);
    $('detail').innerHTML = `<p class="sub">${esc(d.date)}. ${esc(d.place)}</p><h3>${esc(d.name)}</h3><p>${esc(d.story)}</p>
      <dl><dt>Damage</dt><dd>${esc(d.costText)}</dd><dt>Deaths</dt><dd>${esc(d.deaths)}</dd><dt>Homes</dt><dd>${esc(d.homes)}</dd></dl>` +
      (led.length ? `<h4>What followed</h4><ul>${led.map(t => `<li><a href="#${t.l}">${esc(laws[t.l].name)}, ${laws[t.l].year}</a><br>${LINK_TEXT[t.kind]}</li>`).join('')}</ul>` : '') + sources;
  } else {
    $('detail').innerHTML = `<p class="sub">${l.year}. ${esc(l.cite)}</p><h3>${esc(l.name)}</h3><p>${esc(l.what)}</p><p class="open${l.setback ? ' back' : ''}"><b>Left open.</b> ${esc(l.open)}</p>` +
      `<h4>What led to it</h4>` + (l.from.length ? `<ul>${l.from.map(([id, k]) => `<li><a href="#${id}">${esc(disasters[id].name)}, ${disasters[id].year}</a><br>${LINK_TEXT[k]}</li>`).join('')}</ul>` : '<p>No single disaster.</p>') + sources;
  }
  $('copy').onclick = async e => {
    const url = location.href.split('#')[0] + '#' + current;
    try { await navigator.clipboard.writeText(url); e.target.textContent = 'Link copied'; } catch { e.target.textContent = url; }
  };
}
function select(id, scroll) {
  current = id;
  drawExplorer(); drawDetail();
  if (scroll) { $('detail').scrollIntoView({ behavior: 'instant', block: 'start' }); $('detail').focus({ preventScroll: true }); }
}
const open = id => { history.replaceState(null, '', '#' + id); const top = $('list').scrollTop; select(id, innerWidth <= 860); $('list').scrollTop = top; };
$('list').onclick = e => { const b = e.target.closest('button'); if (b) { open(b.dataset.id); document.querySelector(`#list [data-id="${current}"]`)?.focus({ preventScroll: true }); } };
$('bigmap').onclick = e => { if (e.target.dataset.id) open(e.target.dataset.id); };
$('bigmap').onkeydown = e => { if (e.target.dataset?.id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const id = e.target.dataset.id; open(id); document.querySelector(`#bigmap [data-id="${id}"]`).focus({ preventScroll: true }); } };
['q', 'kind', 'sort'].forEach(id => $(id).addEventListener('input', drawExplorer));

/* ---------- Links such as #map-2005-katrina open that record ---------- */
function route() {
  let id = location.hash.slice(1);
  id = OLD_LINKS[id] || id;
  if (disasters[id] || laws[id]) { $('q').value = ''; $('kind').value = 'all'; select(id, true); }
  else if (/^(prog|gate|gov)-/.test(id)) $('money').scrollIntoView();
  else if (/^ref-/.test(id)) $('sources').scrollIntoView();
}
addEventListener('hashchange', route);

/* ---------- Source lists ---------- */
$('official').innerHTML = OFFICIAL_SOURCES.map(([q, name, url]) => `<li><b>${esc(q)}</b>${link([name, url])}</li>`).join('');
$('reading').innerHTML = READING.map(([topic, items]) => `<div><h4>${esc(topic)}</h4>${items.map(([t, who, url]) => `<p>${link([t, url])}<span>${esc(who)}</span></p>`).join('')}</div>`).join('');

$('glossary').innerHTML = GLOSSARY.map(([word, text]) => `<div><dt>${esc(word)}</dt><dd>${esc(text)}</dd></div>`).join('');
const dollars = m => !m.amount ? 'No HUD recovery grant yet, December 2026' : (m.atLeast ? 'At least ' : '') + (m.amount < 1 ? `$${m.amount * 1000} million` : `$${m.amount} billion`);
function moneyBars(id, rows) {
  const most = Math.max(...rows.map(m => m.amount));
  $(id).innerHTML = rows.map(m => `<div class="m-row"><div><b>${esc(m.label)}</b><small>${esc(m.year)}${m.src ? '. ' + link(m.src) : ''}</small></div><div class="m-track"><i style="width:${m.amount / most * 100}%"></i><span${m.amount ? '' : ' class="none"'}>${dollars(m)}</span></div></div>`).join('');
}
moneyBars('hud', HUD_MONEY);
moneyBars('all-money', ALL_MONEY);

select(current, false);
if (document.fonts) document.fonts.ready.then(() => { drawThreads(); route(); }); else route();
}
