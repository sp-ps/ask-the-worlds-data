// Finds the Our World in Data chart for a topic: their live search first, and the
// local list of titles if that search can't be reached.
import { OWID, N, CHARTS, get, chart } from './data.js';
import { plain, stem, FILL } from './search.js';

const idOf = r => r.slug + (r.queryParams || '');

// Their order is good; this only steps past charts that would answer badly.
export function choose(results, topic, places = []) {
  const wantsVs = /\b(vs|versus|by|compared?)\b/.test(topic), wantsFuture = /\b(project\w*|future|forecast|predict\w*)\b/.test(topic);
  const cost = (r, i) => {
    const who = r.originalAvailableEntities || r.availableEntities || [], t = r.title;
    return i + 6 * (places.some(c => !who.includes(N[c])) ? 1 : 0) + 4 * (!places.length && who.length < 30)
      + 3 * (!wantsVs && / vs\.? /.test(t)) + 3 * (!wantsFuture && /projection/i.test(t + (r.variantName || '')))
      + 4 * (/^(Monthly|Weekly|Daily new)/.test(t) && !/\b(month|week|dai)ly\b/.test(topic));
  };
  return results.map((r, i) => [cost(r, i), i, r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => ({ id: idOf(x[2]), t: x[2].title }));
}

export function findLocal(topic) {
  const words = [...new Set(plain(topic).split(' ').filter(w => w && !FILL.has(w)).map(stem))];
  if (!words.length) return [];
  return CHARTS.map(([id, t], i) => {
    const own = plain(t).split(' ').map(stem), hit = words.filter(w => own.includes(w)).length;
    return { id, t, score: hit / words.length - own.length * .01 - i * .00002, hit };
  }).filter(x => x.hit && x.hit >= words.length / 2).sort((a, b) => b.score - a.score).slice(0, 12);
}

export async function find(topic, places) {
  if (!topic) return [];
  try {
    const d = await (await get(OWID + '/api/search?hitsPerPage=12&q=' + encodeURIComponent(topic))).json();
    return dedupe(choose(d.results || [], topic, places));
  } catch (e) {
    console.warn('Live search unavailable, using the local index', e);
    return findLocal(topic);
  }
}
// Moves the best chart we can draw to the front. A chart split into several measures, or one
// whose data can't be downloaded, gives way to a plain one that matches just as many words.
export async function drawable(list, topic) {
  const words = [...new Set(plain(topic).split(' ').filter(w => w && !FILL.has(w)).map(stem))];
  const hits = x => { const own = plain(x.t).split(' ').map(stem); return words.filter(w => own.includes(w)).length; };
  const plainOne = x => chart(x.id).then(c => c.cols.length == 1, () => false);
  if (!list.length || / (vs|versus|by) /.test(' ' + topic + ' ') || await plainOne(list[0])) return list;
  const need = hits(list[0]), rest = list.slice(1, 6).filter(x => hits(x) >= need).slice(0, 3), ok = await Promise.all(rest.map(plainOne));
  const best = rest[ok.indexOf(true)];
  return best ? [best, ...list.filter(x => x != best)] : list;
}
const dedupe = a => a.filter((x, i) => a.findIndex(y => y.t == x.t) == i);
