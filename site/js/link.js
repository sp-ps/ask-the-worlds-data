// The chart's full state, kept in the page address so a link reopens the same chart.
import { validId } from './data.js';
import { PINS } from './search.js';

const VIEWS = ['line', 'map', 'rank', 'scatter', 'table'];

export function encode(s) {
  const p = ['m=' + encodeURIComponent(s.m), 'c=' + (s.home ? '' : s.c.join('-')), 'v=' + s.v];
  if (s.v == 'line' || s.v == 'table') { if (s.from) p.push('from=' + s.from); if (s.to) p.push('to=' + s.to); }
  else if (s.y) p.push('y=' + s.y);
  if (s.v == 'scatter' && s.m2) p.push('m2=' + encodeURIComponent(s.m2));
  if (s.col) p.push('col=' + encodeURIComponent(s.col));
  if (s.v == 'rank') {
    p.push('n=' + s.n);
    if (s.asc) p.push('asc=1');
    if (s.only) p.push('only=1');
  }
  return p.join('&');
}

// Links from the first version used short names, which are the pinned topics' keys.
const toId = s => { try { s = decodeURIComponent(s || ''); } catch { return null; } return Object.hasOwn(PINS, s) ? PINS[s][0] : validId(s) ? s : null; };

export function decode(hash, N) {
  if (hash.includes('--') && !hash.includes('=')) return decodeOld(hash, N);
  const q = {};
  for (const part of hash.split('&')) { const i = part.indexOf('='); if (i > 0) q[part.slice(0, i)] = part.slice(i + 1); }
  const m = toId(q.m), m2 = toId(q.m2);
  if (!m) return null;
  let col = null;
  try { col = decodeURIComponent(q.col || '') || null; } catch {}
  const int = k => /^\d{1,4}$/.test(q[k] || '') ? +q[k] : null;
  return {
    m, m2: m2 != m ? m2 : null, col, c: places(q.c, N),
    v: VIEWS.includes(q.v) ? q.v : 'line', from: int('from'), to: int('to'), y: int('y'),
    n: Math.min(50, int('n') || 15), asc: q.asc == '1', only: q.only == '1', exact: int('y') != null,
  };
}

const places = (s, N) => (s || '').toUpperCase().split('-').filter(c => Object.hasOwn(N, c)).slice(0, 8);

// Links made by the first version: indicator--places--view--years
function decodeOld(hash, N) {
  const p = hash.split('--'), id = s => PINS[Object.keys(PINS).find(k => k.replace(/_/g, '-') == s)]?.[0];
  const m = id(p[0]);
  if (!m) return null;
  const y = (p[3] || '').split('-').map(Number), v = VIEWS.includes(p[2]) ? p[2] : 'line', line = v == 'line';
  return { m, m2: id(p[3]) || null, c: places(p[1], N), v, from: line ? y[0] || null : null, to: line ? y[1] || null : null, y: line ? null : y[0] || null };
}
