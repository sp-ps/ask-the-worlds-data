// The main chart panel: state, controls and start-up.
import { $, N, OWID, init, file, metric, at, near, vals, agg, fmt, low, esc, address, embed } from './data.js';
import { read, prepare, plain, placeCode, PINS } from './search.js';
import { find, drawable } from './find.js';
import { line, map, rank, scatter, table } from './charts.js';
import { encode, decode } from './link.js';
import { feed, clearFeed, more, tops } from './feed.js';

export let S = null;
let timer = 0, seq = 0, asking = 0, shown = null;
const HOME = ['WRL', 'IND', 'CHN', 'USA', 'GBR', 'NGA'];
const VIEWS = [['line', 'Over time'], ['map', 'Map'], ['rank', 'Ranking'], ['scatter', 'Compare two'], ['table', 'Table']];
const AGAINST = ['gdp_per_capita', 'life_expectancy', 'population', 'co2_per_capita', 'child_mortality', 'fertility_rate', 'urban_share', 'hdi', 'happiness', 'literacy_rate', 'corruption_index', 'per_capita_electricity'];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const q = s => '“' + s + '”';

// A place keeps its colour for as long as it is on screen.
const slot = {};
const color = (c, list) => {
  for (const k in slot) if (!list.includes(k)) delete slot[k];
  if (!slot[c]) { const u = Object.values(slot); let i = 1; while (u.includes(i) && i < 8) i++; slot[c] = i; }
  return `var(--c${slot[c]})`;
};

export const setNote = t => { $('note').textContent = t; $('note').hidden = !t; };
export const stop = () => { clearInterval(timer); timer = 0; };

// Opens a chart. Years are fitted to the data once it has arrived.
export function set(o) {
  asking++;
  S = { m: o.m, t: o.t || '', col: o.col || null, m2: o.m2 || null, c: o.c?.length ? o.c.slice() : HOME.slice(), home: !o.c?.length, v: o.v || 'line',
    asc: !!o.asc, only: !!o.only, n: o.n || 15, from: o.from || null, to: o.to || null, y: o.y || null, exact: !!o.exact, also: o.also || [], explain: !!o.explain };
  clearFeed();
  const mine = S;
  // The chart that was asked for gets the connection to itself; the feed follows.
  show().finally(() => { if (S == mine) feed(); });
}

function fit(m) {
  const wanted = S.y || S.from || S.to;
  if (S.explain && wanted && (wanted < m.a || wanted > m.b)) setNote([$('note').textContent, `This data runs from ${m.a} to ${m.b}.`].filter(Boolean).join(' '));
  S.explain = false;
  S.to = clamp(S.to || m.b, m.a + 1, m.b);
  S.from = clamp(S.from || (m.a < 1900 && S.to > 2000 ? 1900 : m.a), m.a, S.to - 1);
  S.y = clamp(S.y || m.y, m.a, m.b);
}

async function ask(text) {
  const k = ++asking, r = read(text);
  $('more').href = OWID + '/search?q=' + encodeURIComponent(text);
  if (!r.pin && !r.topic) { setNote('Add a topic to your question, such as “life expectancy” or “coal use”.'); return; }
  setNote('Searching Our World in Data…');
  const pinned = p => p ? [{ id: PINS[p][0], t: PINS[p][1] }] : null;
  const search = find(r.topic, r.c), live = (list, topic) => list.then(a => drawable(a, topic));
  const [one, two] = await Promise.all([pinned(r.pin) || live(search, r.topic), r.topic2 ? pinned(r.pin2) || live(find(r.topic2, r.c), r.topic2) : []]);
  if (k != asking) return;
  const notes = r.fixed.length ? ['Read ' + r.fixed.map(([a, b]) => `${q(a)} as ${q(b)}`).join(' and ') + '.'] : [];
  if (!one.length) {
    setNote([...notes, `Our World in Data has no chart for ${q(r.topic)}. Try other words. The last chart is still shown.`].join(' '));
    return;
  }
  setNote(notes.join(' '));
  set({ ...r, m: one[0].id, t: one[0].t, m2: two[0]?.id, v: r.v == 'scatter' && !two.length ? 'line' : r.v, also: r.pin ? [] : one.slice(1, 6), explain: true });
  if (r.pin) {
    // The pinned chart is already on its way; fill in the alternatives when they arrive.
    const now = S, a = await search;
    if (S == now) { S.also = a.filter(x => x.id != S.m).slice(0, 5); also(); }
  }
}

function headline(m) {
  const d = m.data, v = S.v;
  if (v == 'line' || v == 'table') {
    const c = S.c.find(x => x != 'WRL' && d[x]) || S.c.find(x => d[x]);
    if (!c) return '';
    let a = null, b = null;
    for (let y = S.from; y <= S.to; y++) { const x = at(d, c, y); if (x != null) { a ??= [y, x]; b = [y, x]; } }
    if (!a || a[0] == b[0]) return a ? `${N[c]}: ${fmt(a[1], m)} in ${a[0]}.` : '';
    const f = b[1] / a[1], times = m.s != '%' && a[1] > 0 && f >= 2 ? ` (${+f.toPrecision(2) >= 1000 ? Math.round(f).toLocaleString('en') : +f.toPrecision(2)} times as much)` : '';
    return `${N[c]}: ${fmt(b[1], m)} in ${b[0]}, ${b[1] > a[1] ? 'up from' : b[1] < a[1] ? 'down from' : 'the same as'} ${fmt(a[1], m)} in ${a[0]}${times}.`;
  }
  if (v == 'scatter') return `Each dot is a country in ${S.y}, or the latest year just before it.`;
  const when = m.k ? `${S.y} or the last figure before it` : S.y;
  if (v == 'rank' && S.only) {
    const o = S.c.map(c => [c, near(d, c, S.y, m.k)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
    return o.length ? `${N[o[0][0]]} is highest of these at ${fmt(o[0][1], m)} in ${when}.` : '';
  }
  const L = vals(d, S.y, m.k).sort((a, b) => b[1] - a[1]);
  if (!L.length) return '';
  const i = S.c.length == 1 && !agg(S.c[0]) ? L.findIndex(x => x[0] == S.c[0]) : -1;
  if (i >= 0) return `${N[S.c[0]]}: ${fmt(L[i][1], m)} in ${when}, number ${i + 1} of ${L.length} countries from the highest.`;
  const x = S.asc ? L.at(-1) : L[0];
  return `${N[x[0]]} is ${S.asc ? 'lowest' : 'highest'} at ${fmt(x[1], m)} in ${when}, among ${L.length} countries with data.`;
}

function also() {
  const a = S.also.filter(x => x.id != S.m);
  $('also').innerHTML = a.length ? '<span class="mut">Or did you mean</span>' + a.map(x => `<button class="chip" data-m="${esc(x.id)}">${esc(x.t)}</button>`).join('') : '';
}

const saveLink = () => { try { history.replaceState(null, '', '#' + encode(S)); } catch {} };

// Daily, text-only and non-downloadable charts are shown in Our World in Data's own frame.
function showTheirs() {
  shown = null;
  const tab = { line: 'chart', scatter: 'chart', rank: 'table' }[S.v] || S.v;
  $('ti').textContent = S.t || 'Chart from Our World in Data';
  $('say').textContent = 'This one can’t be redrawn here, so it is shown straight from Our World in Data.';
  for (const i of ['tabs', 'chips', 'time', 'foot']) $(i).innerHTML = '';
  $('chart').innerHTML = `<iframe title="${esc(S.t)}" src="${esc(embed(S.m, S.c, tab))}" style="width:100%;height:600px;border:0" allow="web-share; clipboard-write" loading="lazy"></iframe>`;
  $('dl').hidden = true;
  also();
  saveLink();
}

export async function show() {
  const k = ++seq, el = $('chart');
  if (S.v == 'scatter' && !S.m2) S.m2 = PINS[S.m == PINS.gdp_per_capita[0] ? 'life_expectancy' : 'gdp_per_capita'][0];
  const slow = setTimeout(() => { if (k == seq) { el.style.opacity = .4; $('main').setAttribute('aria-busy', 'true'); } }, 120);
  const late = setTimeout(() => { if (k == seq) $('say').textContent = 'Our World in Data is slow to answer. Still waiting…'; }, 4000);
  $('source').href = address(S.m);
  let m, mx;
  try {
    [m, mx] = await Promise.all([metric(S.m, S.col), S.v == 'scatter' ? metric(S.m2) : null]);
  } catch (e) {
    if (k == seq) {
      stop();
      if (e.kind == 'network') {
        shown = null;
        $('ti').textContent = 'Our World in Data didn’t answer';
        $('say').textContent = 'Every figure here comes live from their site. Check your connection, then try again.';
        el.innerHTML = '<button class="btn" id="retry">Try again</button>';
        $('retry').onclick = show;
      } else if (e.kind) showTheirs();
      else { console.error(e); $('ti').textContent = 'This chart couldn’t be drawn'; $('say').textContent = 'Open it on Our World in Data with the link below.'; el.innerHTML = ''; }
    }
    return;
  } finally {
    clearTimeout(slow);
    clearTimeout(late);
    if (k == seq) { el.style.opacity = 1; $('main').removeAttribute('aria-busy'); }
  }
  if (k != seq) return;
  shown = m;
  fit(m);
  if (mx && !S.exact) { S.exact = true; S.y = clamp(Math.min(S.y, mx.y, m.y), m.a, m.b); }
  const v = S.v;
  $('ti').textContent = mx ? `${m.t} against ${low(mx)}` : m.t + (v == 'map' || v == 'rank' ? ', ' + S.y : '');
  $('say').textContent = headline(m);
  $('dl').hidden = false;
  $('tabs').innerHTML = VIEWS.map(x => `<button data-v="${x[0]}" aria-pressed="${v == x[0]}">${x[1]}</button>`).join('');
  $('chips').innerHTML = S.c.map(c => `<button class="chip" data-x="${c}" aria-label="Remove ${esc(N[c])}">${v == 'line' ? `<i style="background:${color(c, S.c)}"></i>` : ''}${esc(N[c])} ×</button>`).join('')
    + (S.c.length < 8 ? '<input id="add" list="pl" placeholder="Add a country" aria-label="Add a country">' : '');
  const o = { ...S, col: c => color(c, S.c), pick: c => { S.home = false; S.c = S.c.includes(c) ? S.c.filter(x => x != c) : [...S.c, c].slice(-8); show(); } };
  el.style.minHeight = v == 'rank' && S.only ? 0 : '';
  ({ line, map, rank, scatter, table })[v](el, m, m.data, o, mx, mx?.data);
  if (!S.drag) controls(m, mx); else if ($('yl')) $('yl').textContent = S.y;
  $('foot').innerHTML = `Unit: ${esc(m.u || 'index')}. ${esc(m.d)}${m.k ? ` Maps and rankings use each country’s latest figure from the past ${m.k} years.` : ''}<br>Source: ${esc(m.src)}, via <a href="${esc(address(S.m))}">Our World in Data</a>, fetched live.`;
  also();
  saveLink();
}

function controls(m, mx) {
  const v = S.v;
  const years = (a, b, s, id, label) => `<label>${label} <select id="${id}">${Array.from({ length: b - a + 1 }, (_, i) => `<option${a + i == s ? ' selected' : ''}>${a + i}</option>`).join('')}</select></label>`;
  const pick = (id, label, list, on) => `<label>${label} <select id="${id}" style="max-width:min(100%,300px)">${list.map(([val, t]) => `<option value="${esc(val)}"${val == on ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  let h = m.cols.length > 1 ? pick('col', 'Measure', m.cols.map(c => [c.key, c.name]), m.key) : '';
  if (v == 'line' || v == 'table') h += years(m.a, S.to - 1, S.from, 'fr', 'From') + years(S.from + 1, m.b, S.to, 'to', 'To');
  else {
    h += `<button class="btn" id="play">${timer ? 'Pause' : 'Play'}</button><input id="yr" type="range" min="${mx ? Math.min(Math.max(m.a, mx.a), m.b) : m.a}" max="${m.b}" value="${S.y}" aria-label="Year"><b id="yl">${S.y}</b>`;
    if (v == 'rank') h += `<button class="btn" id="flip">${S.asc ? 'Show highest' : 'Show lowest'}</button><button class="btn" id="only">${S.only ? 'Show all countries' : 'Only my places'}</button>`;
    if (mx) {
      const list = AGAINST.map(p => PINS[p]).filter(p => p[0] != S.m);
      if (!list.some(p => p[0] == S.m2)) list.unshift([S.m2, mx.t]);
      h += pick('mx', 'Against', list, S.m2);
    }
  }
  $('time').innerHTML = h;
}

$('tabs').onclick = e => { const v = e.target.dataset.v; if (v) { stop(); S.v = v; S.exact = false; show(); } };
$('chips').onclick = e => { const b = e.target.closest('[data-x]'); if (b) { S.home = false; S.c = S.c.filter(c => c != b.dataset.x); show(); } };
$('chips').onchange = e => { const k = placeCode.get(plain(e.target.value)); if (k && !S.c.includes(k)) { S.home = false; S.c.push(k); show(); } };
$('also').onclick = e => {
  const id = e.target.dataset.m;
  if (!id) return;
  stop();
  setNote('');
  set({ m: id, t: e.target.textContent, v: S.v, c: S.home ? [] : S.c, also: [...(S.t ? [{ id: S.m, t: S.t }] : []), ...S.also.filter(x => x.id != id)].slice(0, 5) });
};
$('time').addEventListener('change', e => {
  const t = e.target;
  if (t.id == 'fr') S.from = +t.value;
  else if (t.id == 'to') S.to = +t.value;
  else if (t.id == 'mx') { S.m2 = t.value; S.exact = false; }
  else if (t.id == 'col') S.col = t.value;
  else return;
  show();
});
const slide = async y => { S.y = y; S.drag = true; try { await show(); } finally { S.drag = false; } };
$('time').addEventListener('input', e => {
  if (e.target.id != 'yr') return;
  stop();
  if ($('play')) $('play').textContent = 'Play';
  slide(+e.target.value);
});
$('time').addEventListener('click', e => {
  const id = e.target.id;
  if (id == 'flip') { S.asc = !S.asc; show(); }
  if (id == 'only') { S.only = !S.only; show(); }
  if (id != 'play' || !shown) return;
  if (timer) { stop(); e.target.textContent = 'Play'; return; }
  e.target.textContent = 'Pause';
  const first = +$('yr').min, last = shown.y;
  if (S.y >= last) S.y = Math.max(first, last - 40);
  timer = setInterval(() => {
    if (S.y >= last) { stop(); if ($('play')) $('play').textContent = 'Play'; return; }
    slide(S.y + 1);
    if ($('yr')) $('yr').value = S.y;
  }, 350);
});

$('f').onsubmit = e => { e.preventDefault(); const t = $('q').value.trim(); if (t) { stop(); $('q').blur(); ask(t); } };
const EX = ['Top 10 countries by solar power', 'CO2 per person in India, China and USA since 1950', 'Life expectancy vs income', 'Youth unemployment in Spain', 'Child deaths in South Asia', 'Internet users in Kenya', 'Lowest corruption'];
$('ex').innerHTML = EX.map(x => `<button type="button">${x}</button>`).join('');
$('ex').onclick = e => { if (e.target.tagName == 'BUTTON') { stop(); $('q').value = e.target.textContent; ask(e.target.textContent); } };

$('dl').onclick = () => {
  if (!shown) return;
  const m = shown, cell = s => '"' + String(s).replace(/"/g, '""') + '"', rows = ['place,code,year,' + cell(m.t + (m.u ? ' (' + m.u + ')' : ''))];
  for (const c in m.data) m.data[c].slice(1).forEach((v, i) => v != null && rows.push([cell(N[c]), c, m.data[c][0] + i, v].join()));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.join('\n')], { type: 'text/csv' }));
  a.download = m.id.split('?')[0] + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

function fromHash() {
  const o = decode(location.hash.slice(1), N);
  if (o) set(o);
  return !!o;
}
addEventListener('hashchange', () => { if (S && location.hash.slice(1) != encode(S)) { stop(); setNote(''); fromHash(); } });

async function start() {
  const [index, world] = await Promise.all(['index', 'map'].map(file));
  init(index, world);
  prepare();
  document.body.insertAdjacentHTML('beforeend', '<datalist id="pl">' + Object.values(N).sort().map(n => `<option value="${esc(n)}">`).join('') + '</datalist>');
  tops();
  const pin = p => ({ id: PINS[p][0], t: PINS[p][1] });
  if (!fromHash()) set({ m: pin('co2_per_capita').id, t: 'CO₂ emissions per capita', v: 'map', c: ['IND', 'CHN', 'USA', 'GBR', 'NGA'], also: ['co2', 'share_global_cumulative_co2', 'ghg_per_capita', 'energy_per_capita'].map(pin) });
  new IntersectionObserver(e => e[0].isIntersecting && more(), { rootMargin: '300px' }).observe($('end'));
  let w = innerWidth;
  addEventListener('resize', () => { if (innerWidth != w) { w = innerWidth; show(); } });
}
start().catch(e => { console.error(e); $('ti').textContent = 'The page didn’t load. Reload it to try again.'; });
