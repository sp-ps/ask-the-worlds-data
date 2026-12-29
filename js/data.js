// Live data from Our World in Data. Nothing is stored here except chart titles,
// place names and map borders; every figure is fetched when it is needed.
export const OWID = 'https://ourworldindata.org';
export let N = {}, MAP = [], CHARTS = [], TOPICS = {}, POPULAR = 0;

export function init(index, map = []) {
  N = index.names; MAP = map; CHARTS = index.charts; TOPICS = index.topics; POPULAR = index.popular;
}
export const file = n => fetch('data/' + n + '.json').then(r => { if (!r.ok) throw Error(n); return r.json(); });

// Their codes for regions, and ours. Regions have four letters, countries three.
const AREA = { OWID_WRL: 'WRL', OWID_AFR: 'AFRX', OWID_ASI: 'ASIX', OWID_EUR: 'EURX', OWID_NAM: 'NAMX', OWID_SAM: 'SAMX', OWID_OCE: 'OCEX', OWID_EU27: 'EUUX', OWID_HIC: 'HICX', OWID_UMC: 'UMCX', OWID_LMC: 'LMCX', OWID_LIC: 'LICX', OWID_KOS: 'XKX' };
const THEIRS = Object.fromEntries(Object.entries(AREA).map(([a, b]) => [b, a]));
export const agg = c => c.length > 3 || c == 'WRL';

// A chart id is its address on their site: "slug" or "slug?option=value".
export const validId = id => /^[a-z0-9_-]+(\?[\w=&.~-]+)?$/i.test(id || '');
export function address(id, ext = '', extra = '') {
  const [slug, q] = id.split('?'), all = [q, extra].filter(Boolean).join('&');
  return OWID + '/grapher/' + slug + ext + (all ? '?' + all : '');
}
export const embed = (id, places, tab) =>
  address(id, '', 'tab=' + tab + (places.length ? '&country=' + places.map(c => encodeURIComponent(THEIRS[c] || c)).join('~') : ''));

// kind: "network" can be retried; "missing" and "shape" mean we can only embed their chart.
const fail = (kind, why) => Object.assign(Error(why), { kind });
export async function get(url) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout?.(30000) }); } catch (e) { throw fail('network', e.message); }
  if (!r.ok) throw fail(r.status == 429 || r.status >= 500 ? 'network' : 'missing', url + ' gave ' + r.status);
  return r;
}

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch != '"') cell += ch; else if (text[i + 1] == '"') { cell += ch; i++; } else quoted = false; }
    else if (ch == '"') quoted = true;
    else if (ch == ',') { row.push(cell); cell = ''; }
    else if (ch == '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const FIRST = 1750;
export function build(id, csv, meta, now = new Date().getFullYear()) {
  const rows = parseCsv(csv), head = rows[0] || [];
  if (head[2] != 'year') throw fail('shape', 'not yearly data');
  const numeric = k => /^(Numeric|Integer|Decimal|Percentage|Currency|Ratio|)$/.test(meta.columns[k]?.type || '');
  let keys = head.slice(3).filter(k => meta.columns[k] && numeric(k));
  // Bubble-size population columns come along with many charts; they are not the subject.
  const subject = keys.filter(k => !/^population(_historical)?$/.test(k));
  if (subject.length) keys = subject;
  const title = meta.chart.title, versus = / vs\.? /.test(title), cols = [];
  for (const key of keys) {
    const x = head.indexOf(key), points = {}, count = {}, places = new Set();
    let a = Infinity, b = -Infinity;
    for (let i = 1; i < rows.length; i++) {
      const [, code, year] = rows[i], c = AREA[code] || code, raw = rows[i][x], y = +year;
      if (!raw || !Object.hasOwn(N, c) || y < FIRST || !isFinite(raw)) continue;
      (points[c] ??= {})[y] = +raw;
      a = Math.min(a, y); b = Math.max(b, y);
      if (!agg(c)) { places.add(c); if (y <= now) count[y] = (count[y] || 0) + 1; }
    }
    if (a > b) continue;
    const data = {};
    for (const c in points) {
      const ys = Object.keys(points[c]).map(Number), lo = Math.min(...ys), hi = Math.max(...ys);
      data[c] = [lo, ...Array.from({ length: hi - lo + 1 }, (_, i) => points[c][lo + i] ?? null)];
    }
    // Open maps and rankings on the latest year most countries have. Where few countries
    // report in any one year, look back up to ten years instead.
    const years = Object.keys(count).map(Number), last = years.length ? Math.max(...years) : Math.min(b, now);
    const peak = Math.max(0, ...years.filter(y => y > last - 10).map(y => count[y])), sparse = peak < places.size * .5;
    const y = sparse || !years.length ? last : Math.max(...years.filter(y => count[y] >= peak * .85));
    const m = meta.columns[key], unit = m.unit || '', short = (m.shortUnit || '').trim();
    cols.push({
      key, name: m.titleShort || key, u: unit, s: short || (unit.length <= 14 ? unit : ''),
      d: (m.descriptionShort || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'),
      src: (m.citationShort || meta.chart.citation || '').split(/\s+[–-]\s+(?:with|processed)/)[0],
      a, b: Math.max(b, a + 1), y, n: places.size, k: sparse ? 10 : 0, data,
    });
  }
  if (!cols.length) throw fail('shape', 'no yearly figures by country');
  const many = cols.length > 1;
  for (const c of cols) {
    c.id = id;
    c.t = !many && !versus ? title : versus ? c.name : title + ': ' + c.name;
  }
  return { id, title, cols };
}

// Recently used charts stay in memory so that switching views is instant.
const cache = new Map();
export function chart(id) {
  let p = cache.get(id);
  if (p) cache.delete(id);
  else {
    p = Promise.all([
      get(address(id, '.csv', 'csvType=full&useColumnShortNames=true')).then(r => r.text()),
      get(address(id, '.metadata.json', 'useColumnShortNames=true')).then(r => r.json()),
    ]).then(([csv, meta]) => build(id, csv, meta));
    p.catch(() => cache.delete(id));
  }
  cache.set(id, p);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  return p;
}
// One measure of a chart, with cols listing the others.
export const metric = (id, col) => chart(id).then(c => ({ ...(c.cols.find(x => x.key == col) || c.cols[0]), cols: c.cols }));

// A series is [first year, value, value, ...]. near() looks back up to k years.
export const at = (d, c, y) => { const s = d[c]; return s && y >= s[0] ? s[y - s[0] + 1] ?? null : null; };
export const near = (d, c, y, k = 0) => {
  for (let j = 0; j <= k; j++) { const v = at(d, c, y - j); if (v != null) return v; }
  return null;
};
export const vals = (d, y, k = 0) =>
  Object.keys(d).filter(c => !agg(c)).map(c => [c, near(d, c, y, k)]).filter(x => x[1] != null);

export const num = v => {
  const a = Math.abs(v), f = (x, s) => +x.toPrecision(3) + s;
  return a >= 1e12 ? f(v / 1e12, 'T') : a >= 1e9 ? f(v / 1e9, 'B') : a >= 1e6 ? f(v / 1e6, 'M')
    : a >= 1000 ? Math.round(v).toLocaleString('en') : a >= 100 ? String(Math.round(v)) : String(+v.toPrecision(3));
};
export const fmt = (v, m) => {
  const u = m.s || '';
  return u == '%' ? num(v) + '%' : u == '$' ? (v < 0 ? '−$' : '$') + num(Math.abs(v)) : num(v) + (u ? ' ' + u : '');
};
export const low = m => /^[A-Z][a-z]+( |$)/.test(m.t) && !/^(Human Dev|Corruption Per)/.test(m.t) ? m.t[0].toLowerCase() + m.t.slice(1) : m.t;
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const $ = i => document.getElementById(i);
