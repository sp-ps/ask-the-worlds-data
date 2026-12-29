// The chart's full state, kept in the page address so a link reopens the same chart.
const VIEWS = ['line', 'map', 'rank', 'scatter', 'table'];

export function encode(s) {
  const p = ['m=' + s.m, 'c=' + s.c.join('-'), 'v=' + s.v];
  if (s.v == 'line' || s.v == 'table') p.push('from=' + s.from, 'to=' + s.to);
  else p.push('y=' + s.y);
  if (s.v == 'scatter' && s.m2) p.push('m2=' + s.m2);
  if (s.v == 'rank') {
    p.push('n=' + s.n);
    if (s.asc) p.push('asc=1');
    if (s.only) p.push('only=1');
  }
  return p.join('&');
}

export function decode(hash, by, N) {
  if (hash.includes('--')) return decodeOld(hash, by, N);
  const q = {};
  for (const part of hash.split('&')) { const i = part.indexOf('='); if (i > 0) q[part.slice(0, i)] = part.slice(i + 1); }
  if (!Object.hasOwn(by, q.m)) return null;
  const int = k => /^\d{1,4}$/.test(q[k] || '') ? +q[k] : null;
  return {
    m: q.m, m2: Object.hasOwn(by, q.m2) && q.m2 != q.m ? q.m2 : null, c: places(q.c, N),
    v: VIEWS.includes(q.v) ? q.v : 'line', from: int('from'), to: int('to'), y: int('y'),
    n: Math.min(50, int('n') || 15), asc: q.asc == '1', only: q.only == '1', exact: int('y') != null,
  };
}

const places = (s, N) => (s || '').toUpperCase().split('-').filter(c => Object.hasOwn(N, c)).slice(0, 8);

// Links made by the first version: indicator--places--view--years
function decodeOld(hash, by, N) {
  const p = hash.split('--'), id = s => Object.keys(by).find(k => k.replace(/_/g, '-') == s);
  const m = id(p[0]);
  if (!m) return null;
  const y = (p[3] || '').split('-').map(Number), v = VIEWS.includes(p[2]) ? p[2] : 'line', line = v == 'line';
  return { m, m2: id(p[3]) || null, c: places(p[1], N), v, from: line ? y[0] || null : null, to: line ? y[1] || null : null, y: line ? null : y[0] || null };
}
