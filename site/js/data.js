// Indicators, places and data files, plus number formatting.
export let M = [], N = {}, MAP = [], by = {};

const cache = {};
export const file = n => cache[n] ??= fetch('data/' + n + '.json')
  .then(r => { if (!r.ok) throw Error(n); return r.json(); })
  .catch(e => { delete cache[n]; throw e; });
export const load = id => file('pack' + by[id].p).then(d => d[id]);

export function init(index, map = []) {
  M = index.metrics; N = index.names; MAP = map;
  by = Object.fromEntries(M.map(m => [m.id, m]));
}

// Aggregates (continents, income groups) have four-letter codes.
export const agg = c => c.length > 3 || c == 'WRL';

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
export const low = m => /^(CO|GDP|Human|Corr)/.test(m.t) ? m.t : m.t[0].toLowerCase() + m.t.slice(1);
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const $ = i => document.getElementById(i);

// Indicators most like m, closest first. m.w is the title's word set, from search.js.
export const rel = m => {
  const f = x => (x.g == m.g ? 3 : 0) + [...x.w].filter(w => m.w.has(w)).length - (/change/.test(x.t) ? 3 : 0);
  return M.filter(x => x != m).sort((a, b) => f(b) - f(a));
};
