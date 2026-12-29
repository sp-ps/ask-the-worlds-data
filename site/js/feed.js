// The endless list of related charts under the main one, each loaded live as you scroll.
import { $, N, CHARTS, TOPICS, POPULAR, metric, low, esc } from './data.js';
import { line, map, rank, scatter, mover } from './charts.js';
import { plain, stem, FILL, PINS } from './search.js';
import { S, set, setNote, stop } from './app.js';

const SETS = ['WRL HICX UMCX LMCX LICX', 'BRA RUS IND CHN ZAF', 'IND PAK BGD LKA NPL', 'USA CHN IND JPN DEU', 'DEU FRA GBR ITA ESP POL', 'NGA ETH EGY KEN ZAF', 'IDN VNM THA PHL MYS', 'ASIX AFRX EURX NAMX SAMX', 'MEX BRA ARG COL CHL', 'SAU ARE IRN TUR ISR', 'AUS CAN KOR SWE NOR'].map(s => s.split(' '));
const KINDS = ['line', 'map', 'rank', 'scatter', 'mover'];
const AGAINST = ['gdp_per_capita', 'life_expectancy', 'urban_share', 'hdi', 'fertility_rate'];
const BATCH = 3;
let next = 0, pool = [], topic = '', busy = -1, run = 0, misses = 0;

const simple = ([, t]) => !/ vs\.? |projection|breakdown|by source/i.test(t);
const words = t => plain(t).split(' ').filter(w => !FILL.has(w)).map(stem);

// Drops the current list and ignores anything still on its way.
export function clearFeed() {
  run++;
  pool = [];
  $('grid').innerHTML = '';
}

export function feed() {
  run++;
  next = misses = 0;
  if (topic) {
    const inTopic = new Set(TOPICS[topic]);
    pool = CHARTS.filter(c => inTopic.has(c[0]) && simple(c)).map(c => c[0]);
  } else {
    const mine = new Set(words(CHARTS.find(c => c[0] == S.m)?.[1] || S.t));
    const near = CHARTS.filter(c => c[0] != S.m && c[2] > 60 && simple(c)).map((c, i) => {
      const w = words(c[1]), hit = w.filter(x => mine.has(x)).length;
      return [hit ? hit / Math.sqrt(w.length) - i * .0002 : 0, c[0]];
    }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 18).map(x => x[1]);
    const far = CHARTS.slice(0, POPULAR).filter(c => c[2] > 60 && simple(c) && !near.includes(c[0])).map(c => c[0]);
    for (let i = far.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [far[i], far[j]] = [far[j], far[i]]; }
    pool = [];
    while (near.length || far.length) { if (near.length) pool.push(near.shift()); if (far.length) pool.push(far.shift()); }
  }
  $('grid').innerHTML = '';
  $('end').textContent = 'Drawing more charts…';
  more();
}

const wanted = () => $('end').getBoundingClientRect().top < innerHeight + 300;

export async function more() {
  if (busy == run || !pool.length || !wanted()) return;
  const k = busy = run, first = next;
  next += BATCH;
  // Each card appears as soon as its data arrives, so one slow download holds nothing up.
  await Promise.all(Array.from({ length: BATCH }, (_, j) => prepare(first + j).then(c => {
    if (k != run || !c) return;
    misses = 0;
    draw(c);
  }, e => { if (k == run && e.kind == 'network') misses++; })));
  if (k != run) return;
  busy = -1;
  if (misses >= 2 * BATCH) { $('end').textContent = 'Our World in Data isn’t answering right now. Scroll or reload to try again.'; misses = 0; return; }
  if (wanted()) setTimeout(more, 50);
}

async function prepare(i) {
  const lap = Math.floor(i / pool.length), id = pool[i % pool.length];
  let kind = KINDS[(i + lap) % 5], other = PINS[AGAINST[(i + lap) % 5]][0];
  if (other == id) other = PINS.population[0];
  const [m, mx] = await Promise.all([metric(id), kind == 'scatter' ? metric(other) : null]);
  // A chart needs a spread of countries for a map or ranking, and history for a line.
  if (kind != 'line' && m.n < 20) kind = 'line';
  if (kind == 'line' && m.b - m.a < 3) kind = m.n < 20 ? null : 'rank';
  if (kind == 'mover' && (m.y - m.a < 21 || /change|growth/i.test(m.t))) kind = 'rank';
  if (!kind) return null;
  let c = i % 3 ? SETS[(i * 7 + lap * 3) % SETS.length] : S.c.length > 1 ? S.c.slice(0, 6) : SETS[0];
  if (!c.some(x => m.data[x])) c = Object.keys(m.data).slice(0, 5);
  const y = Math.max(Math.min(m.a + 20, m.y), m.y - Math.floor(lap / 5) * 5);
  return { i, lap, m, mx: kind == 'scatter' ? mx : null, kind, c, y: kind == 'scatter' ? Math.max(m.a, Math.min(y, mx.y)) : y };
}

function draw({ i, lap, m, mx, kind, c, y }) {
  const title = { line: m.t, map: `${m.t}, ${y}`, rank: `Highest: ${low(m)}, ${y}`, mover: `Biggest rises and falls: ${low(m)}, ${y - 20} to ${y}`, scatter: mx && `${m.t} against ${low(mx)}, ${y}` }[kind];
  const o = { small: 1, c, y, n: 8, from: Math.max(m.a, m.b - [60, 35, 120][(i + lap) % 3]), to: m.b, col: x => `var(--c${c.indexOf(x) + 1})` };
  const a = document.createElement('article');
  a.innerHTML = `<h3>${esc(title)}</h3><p class="mut">${esc(m.u)}</p><div class="c"></div><p class="mut" style="margin-bottom:10px">${esc(m.src.slice(0, 90))}${m.src.length > 90 ? '…' : ''}</p><button class="btn">Open this chart</button>`;
  $('grid').append(a);
  try {
    ({ line, map, rank, mover, scatter })[kind](a.querySelector('.c'), m, m.data, o, mx, mx?.data);
  } catch (e) { console.error(e); a.remove(); return; }
  a.querySelector('button').onclick = () => {
    stop();
    setNote('');
    set({ m: m.id, t: m.t, m2: mx?.id, c: kind == 'line' || kind == 'scatter' ? c : S.c, v: kind == 'mover' ? 'table' : kind, y, exact: true, from: kind == 'mover' ? y - 20 : o.from, to: kind == 'mover' ? y : null });
    scrollTo({ top: 0, behavior: 'smooth' });
  };
}

$('top').onclick = e => { const b = e.target.closest('button'); if (b) { topic = b.dataset.g; tops(); feed(); } };
export const tops = () => $('top').innerHTML = ['', ...Object.keys(TOPICS)].map(g => `<button class="btn" data-g="${esc(g)}" aria-pressed="${g == topic}">${g ? esc(g) : 'Everything'}</button>`).join('');
